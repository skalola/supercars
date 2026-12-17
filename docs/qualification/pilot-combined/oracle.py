"""Cross-check the application solver on unequal resistive bridges."""
import sys, json, math, subprocess, re
from sympy import Matrix
from z3 import Reals, Solver, Or, unsat, sat
rows = list(map(json.loads, sys.stdin))
assert len(rows)==80 and len({tuple(r['r']) for r in rows})==80
for row in rows:
    v=row['volts']
    a,b,c,d,e=row['r']
    # Independent loop-current equations, with positive bridge current from x to y.
    i,j,k = Matrix([[a+b,0,-b],[0,c+d,d],[-b,d,b+d+e]]).inv()*Matrix([v,v,0])
    x,y=v-a*i,v-c*j
    for name,target in [('x',x),('y',y),('supplyAmps',i+j),('milliwatts',1000*v*(i+j))]:
        assert math.isclose(row[name],float(target),rel_tol=1e-9,abs_tol=1e-10), (row,name)
    u,w=Reals('u w')
    s=Solver()
    s.add((v-u)/a==u/b+(u-w)/e,(v-w)/c==w/d+(w-u)/e)
    assert s.check()==sat
    s.add(Or(u*x.q!=int(x.p), w*y.q!=int(y.p)))
    assert s.check()==unsat
    deck=f"""DC qualification
V1 p 0 {v}
R1 p x {a}
R2 x 0 {b}
R3 p y {c}
R4 y 0 {d}
R5 x y {e}
.control
set numdgt=15
op
print v(x) v(y) i(v1)
quit
.endc
.end
"""
    out=subprocess.run(['ngspice','-n','-b'],input=deck,text=True,capture_output=True,check=True,timeout=10)
    for label,target in [('v(x)',x),('v(y)',y),('i(v1)',-i-j)]:
        match=re.search(r'^'+re.escape(label)+r'\s*=\s*(\S+)',out.stdout,re.M)
        assert match and math.isclose(float(match[1]),float(target),rel_tol=1e-8,abs_tol=1e-10), (out,label)
print(json.dumps(dict(bridges=len(rows),seed=17523,checksPerNetwork=dict(sympy=4,z3=2,ngspice=3))))
