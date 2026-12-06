"use client";

export function SelectQueue() {
  return (
    <label>
      <input
        type="checkbox"
        onChange={(event) => {
          const control = event.currentTarget;
          for (const row of control.form?.querySelectorAll<HTMLInputElement>(
            'input[name="id"][type="checkbox"]',
          ) ?? [])
            row.checked = control.checked;
        }}
      />
      Select this page
    </label>
  );
}
