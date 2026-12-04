import { coolingSources } from "./cooling-sources";
import { airAndBoostSources } from "./air-and-boost-sources";
import { engineCombustionSources } from "./engine-combustion-sources";
import type { MechanicEvidence } from "./contracts";
import { fuelAndDieselSources } from "./fuel-and-diesel-sources";

type SourceReference = {
  sourceType: MechanicEvidence["sourceType"];
  title: string;
  revision: string;
  href: string;
  applicability: string;
  use: "PUBLIC_LINK_REFERENCE";
};

export const mechanic100Sources = {
  ...fuelAndDieselSources,
  ...coolingSources,
  ...airAndBoostSources,
  ...engineCombustionSources,
  hondaDoorActuator: {
    sourceType: "OEM", title: "Honda example of a confirmed door-lock actuator fault", revision: "Product update 14-083, January 2015",
    href: "https://static.nhtsa.gov/odi/tsbs/2015/CSC-10057462-8135.pdf#page=1",
    applicability: "Listed CR-V campaign vehicles illustrate a possible actuator fault. This does not determine applicability to another vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmOilLeakIsolation: {
    sourceType: "OEM", title: "GM oil-filter area leak identification example", revision: "PIP5392, April 2016",
    href: "https://static.nhtsa.gov/odi/tsbs/2016/SB-10083859-5448.pdf#page=1",
    applicability: "Specified GM V6 applications illustrate distinguishing a filter seal from a nearby gasket or sealing surface.", use: "PUBLIC_LINK_REFERENCE",
  },
  mitsubishiWindowControls: {
    sourceType: "OEM", title: "Mitsubishi power window operating conditions and controls", revision: "TSB-21-42A-002, 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10191964-0001.pdf#page=3",
    applicability: "Listed Mitsubishi systems illustrate that window lock, retained power and network control affect switch behavior.", use: "PUBLIC_LINK_REFERENCE",
  },
  mitsubishiWindowAuto: {
    sourceType: "OEM", title: "Mitsubishi automatic window travel example", revision: "TSB-19-42A-002REV, October 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10167799-9999.pdf#page=1",
    applicability: "Listed Mitsubishi vehicles illustrate how one-touch operation can be affected separately. Confirm the exact vehicle procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  stellantisFrontWindowCircuit: {
    sourceType: "OEM", title: "Stellantis front window command and wiring example", revision: "GPOP 9100399, August 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11005414-0001.pdf#page=1",
    applicability: "Front door module-controlled windows in listed 2022–2024 Ram DT vehicles illustrate separate command, wiring and travel checks.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmWindowTravel: {
    sourceType: "OEM", title: "GM side window electrical and mechanical checks", revision: "PI0018B, November 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/MC-10118862-9999.pdf#page=1",
    applicability: "Listed GM vehicles illustrate separating motor operation, glass fit and regulator or guide binding. Use the procedure for the fitted circuit and motor.", use: "PUBLIC_LINK_REFERENCE",
  },
  scionManualTransaxleNoise: {
    sourceType: "OEM", title: "Scion manual transaxle input shaft noise example", revision: "S-SB-0008-13, February 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/MC-10133842-9999.pdf#page=2",
    applicability: "Specified Scion tC manual transaxles illustrate localizing a sound and comparing clutch states before inspecting the input assembly.", use: "PUBLIC_LINK_REFERENCE",
  },
  toyotaGearWhine: {
    sourceType: "OEM", title: "Toyota manual transmission gear-related whine example", revision: "T-SB-0186-17, February 2017",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10131782-9999.pdf#page=1",
    applicability: "Specified Tacoma manual transmissions illustrate that noise in particular gears can have an external sound path.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmFinalDriveNoise: {
    sourceType: "OEM", title: "GM differential and transmission noise localization example", revision: "PIP5015, April 2012",
    href: "https://static.nhtsa.gov/odi/tsbs/2012/SB-10044243-2721.pdf#page=1",
    applicability: "Specified GM hybrid rear axles illustrate separate acoustic localization and applicable final-drive inspection. Transaxle procedures and limits differ.", use: "PUBLIC_LINK_REFERENCE",
  },
  mazdaWheelNoiseMimic: {
    sourceType: "OEM", title: "Mazda wheel bearing noise resembling drivetrain noise", revision: "SA-006/22, February 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10208564-0001.pdf#page=1",
    applicability: "Listed Mazda vehicles illustrate the need to localize rolling noise before attributing it to a transmission or differential.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmShiftAdaptation: {
    sourceType: "OEM", title: "GM transmission shift adaptation and post-repair checks", revision: "16-NA-019, July 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11005020-0001.pdf#page=2",
    applicability: "Listed GM eight-speed applications illustrate how adaptation and calibration relate to repair and shift feel. Confirm the exact vehicle procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  genesisShiftHarness: {
    sourceType: "OEM", title: "Genesis harsh-shift transmission wiring checks", revision: "21-AT-010HG, 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10253037-0001.pdf#page=2",
    applicability: "Listed Genesis vehicles illustrate checking the transmission control harness and verifying the symptom after repair.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordInternalClutchLeak: {
    sourceType: "OEM", title: "Ford harsh shift and internal clutch circuit leak example", revision: "25-2475, October 2025",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11024874-0001.pdf#page=1",
    applicability: "Listed North American 10R80 applications illustrate a localized internal clutch circuit leak. No fault or bulletin applicability is implied for another configuration.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordClutchCircuitTest: {
    sourceType: "OEM", title: "Ford vehicle-specific clutch circuit leak test", revision: "SSM 54719",
    href: "https://static.nhtsa.gov/odi/tsbs/2026/MC-11031262-0001.pdf#page=1",
    applicability: "Listed 2021–2026 10R80 applications illustrate the need for a validated internal clutch circuit test. Use the current procedure for the actual unit.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordTransmissionStop: {
    sourceType: "OEM", title: "Ford transmission overtemperature stop warning", revision: "Owner's manual, Information Messages",
    href: "https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?ProcUid=G1724557&Uid=G1724555&buildtype=web&countryCode=USA&div=f&languageCode=en&userMarket=CAN&vFilteringEnabled=False&variantid=3618",
    applicability: "Ford stop-message example. Cooldown instructions must match the exact vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  hyundaiTransmissionTemperatureSensor: {
    sourceType: "OEM", title: "Hyundai transaxle oil temperature sensor code reference", revision: "20-AT-014H, April 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10174799-0001.pdf#page=1",
    applicability: "Listed Hyundai vehicles illustrate P0711, P0712, and P0713. Follow the procedure for the actual transmission.", use: "PUBLIC_LINK_REFERENCE",
  },
  bmwTransmissionCooling: {
    sourceType: "OEM", title: "BMW automatic transmission cooler thermostat example", revision: "SI B24 05 16, October 2016",
    href: "https://static.nhtsa.gov/odi/tsbs/2016/MC-10146887-9999.pdf#page=1",
    applicability: "Specific G12 N63R build ranges illustrate a fluid cooling fault. The exact cooling circuit requires verification.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmTransmissionFluidLevel: {
    sourceType: "OEM", title: "GM temperature-dependent transmission fluid level procedure", revision: "21-NA-169, May 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11000363-0001.pdf#page=2",
    applicability: "Listed GM transmissions illustrate temperature-sensitive level checks. Use the applicable procedure and limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmInternalOilNoise: {
    sourceType: "OEM", title: "GM internal engine noise and oil delivery inspection after service", revision: "10-06-01-003C, September 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/SB-10053866-5182.pdf#page=3",
    applicability: "Listed GM configurations illustrate an oil delivery failure after filter work. Localize the fault in the actual engine.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmBearingEvidence: {
    sourceType: "OEM", title: "GM evidence review for suspected bearing debris", revision: "PIP5216C, November 2015",
    href: "https://static.nhtsa.gov/odi/tsbs/2015/MC-10115129-9999.pdf#page=2",
    applicability: "Listed GM HFV6 configurations illustrate verification of debris origin and extent.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmBearingClearance: {
    sourceType: "OEM", title: "GM bearing clearance, oil pressure and noise example", revision: "16-NA-222, June 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10163193-9999.pdf#page=5",
    applicability: "The bulletin illustrates links between journal clearance, low pressure and noise. Measurements require applicable engine limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  mahleBearingOilFilm: {
    sourceType: "PART_MANUFACTURER", title: "MAHLE bearing failure and oil film principles", revision: "Publisher technical guidance",
    href: "https://www.mahle-aftermarket.com/na/en/support/installation-tips/bearings-failure-prevention.jsp",
    applicability: "General bearing failure mechanisms. Confirm findings with the applicable engine inspection.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmIntakeKnock: {
    sourceType: "OEM", title: "GM acoustic knock localization example", revision: "20-NA-205, 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10183204-9999.pdf#page=1",
    applicability: "Listed GM vehicles illustrate a sound that can resemble an internal knock. Verify sound origin in the actual engine.", use: "PUBLIC_LINK_REFERENCE",
  },
  hyundaiDrumInspection: {
    sourceType: "OEM", title: "Hyundai service drum, shoe and hardware inspection", revision: "21-BR-002H, 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10190038-0001.pdf#page=15",
    applicability: "Hyundai rear service drum example. Drum diameter, lining, spring and clearance checks use exact vehicle limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  toyotaDrumMounting: {
    sourceType: "OEM", title: "Toyota rear drum and axle flange fit example", revision: "T-SB-0023-19, March 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10158573-9999.pdf#page=1",
    applicability: "Scoped Tacoma with BD20 differential. Mounting-fit findings require the actual axle and drum configuration.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordPartTime4wd: {
    sourceType: "OEM", title: "Ford part-time 4WD guidance for hard surfaces", revision: "Owner's manual, Using Four-Wheel Drive",
    href: "https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?ProcUid=G2370986&Uid=G2371372&buildtype=web&countryCode=USA&div=f&languageCode=en&vFilteringEnabled=False&variantid=10133",
    applicability: "Ford selectable 4WD example. Confirm the permitted modes in the exact vehicle's manual.", use: "PUBLIC_LINK_REFERENCE",
  },
  stellantisTireCircumference: {
    sourceType: "OEM", title: "Stellantis tire circumference and driveline binding example", revision: "S1821000001 Rev A, April 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10221150-9999.pdf#page=1",
    applicability: "Stellantis service guidance on unmatched tires. The limit and method depend on vehicle configuration.", use: "PUBLIC_LINK_REFERENCE",
  },
  subaruTransferBind: {
    sourceType: "OEM", title: "Subaru binding while turning and transfer clutch example", revision: "Tech Tips, November 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10183695-0001.pdf#page=5",
    applicability: "Subaru AWD service example. Tire-match and transfer-clutch checks depend on the specific system.", use: "PUBLIC_LINK_REFERENCE",
  },
  hyundaiBearingLocalization: {
    sourceType: "OEM", title: "Hyundai wheel-bearing noise localization", revision: "19-DS-001H-1, February 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10154545-9999.pdf#page=2",
    applicability: "Hyundai example of comparing sound at wheel ends and other suspected sources.", use: "PUBLIC_LINK_REFERENCE",
  },
  audiWheelNoise: {
    sourceType: "OEM", title: "Audi wheel-bearing and tire rolling noise comparison", revision: "2020 Audi technical bulletin",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10177409-0001.pdf#page=2",
    applicability: "Scoped Audi model and year example. The side heard by a driver can differ from the source.", use: "PUBLIC_LINK_REFERENCE",
  },
  mazdaWheelNoiseComparison: {
    sourceType: "OEM", title: "Mazda wheel and tire noise comparison", revision: "November 2025 service alert",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11026347-0001.pdf#page=2",
    applicability: "Scoped Mazda models. Illustrates qualified comparisons among wheel bearings, wheels, tires, and driveline noise.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmHalogenLamp: {
    sourceType: "OEM", title: "GM halogen low-beam and connector diagnosis", revision: "24-NA-115, June 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11004935-0001.pdf#page=1",
    applicability: "Specified Silverado medium-duty halogen headlamps. Check the exact lamp architecture.", use: "PUBLIC_LINK_REFERENCE",
  },
  mitsubishiLampControl: {
    sourceType: "OEM", title: "Mitsubishi exterior lighting control-circuit checks", revision: "TSB-23-00-020, November 2023",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10246272-0001.pdf#page=25",
    applicability: "2023 Outlander PHEV exterior-lighting diagnostic example. Signals and limits depend on the installed system.", use: "PUBLIC_LINK_REFERENCE",
  },
  nissanLedLamp: {
    sourceType: "OEM", title: "Nissan LED headlamp warning and circuit example", revision: "NTB18-043, June 2018",
    href: "https://static.nhtsa.gov/odi/tsbs/2018/MC-10143276-9999.pdf#page=4",
    applicability: "Specified Nissan models with LED lamps. Illustrates distinguishing the assembly from its warning-signal wiring.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmCamReference: {
    sourceType: "OEM", title: "GM cam/crank correlation and position target example", revision: "PIP3423L, October 2015",
    href: "https://static.nhtsa.gov/odi/tsbs/2015/SB-10075398-2280.pdf#page=1",
    applicability: "Scoped GM engine examples distinguishing timing drive faults from a shifted crank position target.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmCamActuatorOil: {
    sourceType: "OEM", title: "GM cam actuator oil supply and correlation example", revision: "PIP4543D, July 2015",
    href: "https://static.nhtsa.gov/odi/tsbs/2015/MC-10114612-9999.pdf#page=1",
    applicability: "Listed GM 1.6 L and 1.8 L configurations with a specific actuator service history.", use: "PUBLIC_LINK_REFERENCE",
  },
  vwTimingSlip: {
    sourceType: "OEM", title: "Volkswagen correlation code and timing-drive rattle example", revision: "15-12-01, July 2012",
    href: "https://static.nhtsa.gov/odi/tsbs/2012/SB-10045560-1452.pdf#page=1",
    applicability: "Historical Volkswagen example for specified CCTA and CBFA engines. Correlation with noise is a safety concern rather than a universal diagnosis.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaParkingBrakeWarning: {
    sourceType: "OEM", title: "Honda electric parking brake warning example", revision: "2024 CR-V owner's manual",
    href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/A3A02424IOM/enu/details/131240047-15984.html",
    applicability: "Scoped owner warning. Follow the instructions for the exact vehicle and warning.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaParkingBrakeConditions: {
    sourceType: "OEM", title: "Honda parking brake release prerequisites", revision: "2026 Passport owner's manual",
    href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/A3BM2626IOM/enu/details/661635d52f7325-86348577.html",
    applicability: "Example of model-specific manual and automatic release prerequisites.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmParkingBrakeResistance: {
    sourceType: "OEM", title: "GM parking brake actuator circuit example", revision: "PIT5662F, 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10201321-9999.pdf#page=1",
    applicability: "Scoped GM example distinguishing wiring resistance from the actuator. Use the installed system’s test limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  volvoParkingBrakeMovement: {
    sourceType: "OEM", title: "Volvo electronic parking brake movement example", revision: "TJ 27500, July 2013",
    href: "https://static.nhtsa.gov/odi/tsbs/2013/SB-10053205-7689.pdf#page=2",
    applicability: "Scoped workshop service-mode example separating electrical issues from mechanical binding.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordIdleTrim: {
    sourceType: "OEM", title: "Ford comparison of fuel correction at idle and higher engine speed", revision: "04-17-4, September 2004",
    href: "https://www.fordservicecontent.com/pubs/content/~WT/~MUS~LEN/3602/tsb04-17-04.pdf#page=2",
    applicability: "Scoped Ford, Lincoln and Mercury example. Operating points, parameters and trim thresholds depend on the engine and procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  subaruLeanDiagnosis: {
    sourceType: "OEM", title: "Subaru intake-air and exhaust-leak checks for lean indications", revision: "Tech Tips, December 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10185095-0001.pdf#page=3",
    applicability: "Illustrates unmetered intake air and exhaust air ingress ahead of mixture sensing. Confirm the applicable architecture.", use: "PUBLIC_LINK_REFERENCE",
  },
  subaruCatalystDiagnosis: {
    sourceType: "OEM", title: "Subaru catalyst monitor diagnostic example", revision: "09-110-23R, November 2023",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10246083-0001.pdf#page=1",
    applicability: "Scoped P0420 diagnostic procedure. Other active faults and operating conditions matter before attributing a catalyst result.", use: "PUBLIC_LINK_REFERENCE",
  },
  toyotaCatalystLeak: {
    sourceType: "OEM", title: "Toyota exhaust leak effects on catalyst and oxygen-sensor codes", revision: "T-TT-0686-22, March 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10210372-9999.pdf#page=1",
    applicability: "Historical U.S. 2GR-FKS and 2GR-FXS example. Use the current procedure for the exact vehicle.", use: "PUBLIC_LINK_REFERENCE",
  },
  epaMonitorReadiness: {
    sourceType: "TRUSTED_REFERENCE", title: "U.S. EPA OBD readiness guidance", revision: "EPA420-R-01-015, June 2001",
    href: "https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P1002KRN.TXT",
    applicability: "General meaning of an incomplete OBD monitor.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaBrakePedalSafety: {
    sourceType: "OEM", title: "Honda brake pedal and brake warning safety guidance", revision: "2025 HR-V owner's manual",
    href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/A3V02525IOM/enu/details/131237047-15984.html",
    applicability: "Scoped warning and lost pedal resistance example. Follow the exact vehicle's stop guidance.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmBrakePedalTravel: {
    sourceType: "OEM", title: "GM spongy pedal travel test example", revision: "15-NA-049, November 2015",
    href: "https://static.nhtsa.gov/odi/tsbs/2015/MC-10250035-9999.pdf#page=1",
    applicability: "Specified 2015 Cadillac SRX build range. Pedal travel limits depend on the exact vehicle, test force and booster state.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordSoftBrakePedal: {
    sourceType: "OEM", title: "Ford low or spongy brake pedal inspection example", revision: "21N11 attachment III, December 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10205727-0001.pdf#page=29",
    applicability: "Scoped Ford, Mercury and Lincoln hydraulic service example. It distinguishes leak, air and master-cylinder checks.", use: "PUBLIC_LINK_REFERENCE",
  },
  mitsubishiBrakeBypass: {
    sourceType: "OEM", title: "Mitsubishi example of master cylinder internal bypass", revision: "05V299 owner campaign communications",
    href: "https://static.nhtsa.gov/odi/rcl/2005/RCMN-05V299-1987.PDF#page=3",
    applicability: "Scoped Mitsubishi Eclipse example of spongy pedal feel associated with reduced hydraulic efficiency.", use: "PUBLIC_LINK_REFERENCE",
  },
  volvoAirflowDiagnostic: {
    sourceType: "OEM", title: "Volvo blower and air-path restriction example", revision: "Parking cooler guide, June 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10213504-0001.pdf#page=11",
    applicability: "Scoped commercial parking cooler example distinguishing blower and duct or intake faults. Check the installed system's procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  porscheEvaporatorAirflow: {
    sourceType: "OEM", title: "Porsche low vent airflow with continued blower operation", revision: "Macan Advanced Technical Information 1501",
    href: "https://static.nhtsa.gov/odi/tsbs/2015/MC-10126445-9999.pdf#page=1",
    applicability: "Scoped Macan example describing evaporator icing under certain conditions. Timing alone does not identify icing.", use: "PUBLIC_LINK_REFERENCE",
  },
  stellantisEvaporatorAirflow: {
    sourceType: "OEM", title: "Stellantis evaporator icing and airflow example", revision: "S2424000009, October 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11009454-0001.pdf#page=1",
    applicability: "Service case example. Evaporator icing can restrict air delivery without identifying a failed evaporator.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaOilPressureWarning: {
    sourceType: "OEM", title: "Honda low engine oil pressure warning", revision: "2025 Pilot owner's manual",
    href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/AT902525IOM/enu/details/131247047-15984.html",
    applicability: "Scoped owner warning example. Follow the exact vehicle’s manual.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmOilPressureMeasurement: {
    sourceType: "OEM", title: "GM physical oil-pressure and test-port example", revision: "24-NA-173, September 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11009029-0001.pdf#page=2",
    applicability: "Scoped GM engines and build ranges. Pressure readings and thresholds depend on test port and operating conditions.", use: "PUBLIC_LINK_REFERENCE",
  },
  subaruNetworkCodes: {
    sourceType: "OEM", title: "Subaru network code and module supply diagnostics", revision: "Tech Tips, October 2021",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10203860-0001.pdf#page=6",
    applicability: "Subaru example of comparing reporting modules with missing modules and checking shared power and grounds.", use: "PUBLIC_LINK_REFERENCE",
  },
  subaruNetworkTopology: {
    sourceType: "OEM", title: "Subaru CAN network topology diagnostic example", revision: "Tech Tips, January 2023",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10232232-0001.pdf#page=5",
    applicability: "Illustrates differences among Subaru network configurations. Network targets depend on the bus and test point.", use: "PUBLIC_LINK_REFERENCE",
  },
  stellantisNetworkSplice: {
    sourceType: "OEM", title: "Stellantis shared network splice example", revision: "S2008000074, May 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10176541-9999.pdf#page=1",
    applicability: "Scoped engineering case illustrating multiple CAN reports associated with a shared connection.", use: "PUBLIC_LINK_REFERENCE",
  },
  sachsClutchSlip: {
    sourceType: "PART_MANUFACTURER", title: "SACHS manual clutch slip causes", revision: "Public technical reference",
    href: "https://www.sachsperformance.com/en/sachs-service-clutch-slips",
    applicability: "General manual friction-clutch examples covering clamping, friction, and release-system causes.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaManualClutch: {
    sourceType: "OEM", title: "Honda manual clutch friction-disc wear example", revision: "22-017, September 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10219641-0001.pdf#page=1",
    applicability: "Example limited to the bulletin's 2020–21 Civic 1.5L turbo manual configurations.", use: "PUBLIC_LINK_REFERENCE",
  },
  sachsClutchRelease: {
    sourceType: "PART_MANUFACTURER", title: "SACHS manual clutch release-system fault examples", revision: "Public technical reference",
    href: "https://www.sachsperformance.com/en/sachs-service-clutch-does-not-disengage",
    applicability: "General release travel and clutch drag examples. Confirm the installed release architecture and manufacturer limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmManualShift: {
    sourceType: "OEM", title: "GM manual transmission shifting symptom example", revision: "PIE0298A, July 2014",
    href: "https://static.nhtsa.gov/odi/tsbs/2014/SB-10056256-9312.pdf#page=1",
    applicability: "Symptom collection on scoped Cruze and Sonic vehicles. The bulletin does not identify a universal cause.", use: "PUBLIC_LINK_REFERENCE",
  },
  mazdaDriveVibration: {
    sourceType: "OEM", title: "Mazda acceleration vibration and inner drive joint example", revision: "03-003/16, August 2016",
    href: "https://static.nhtsa.gov/odi/tsbs/2016/SB-10092505-6903.pdf#page=1",
    applicability: "Scoped example for the bulletin's Mazda CX-5 automatic configurations.", use: "PUBLIC_LINK_REFERENCE",
  },
  danaShaftVibration: {
    sourceType: "PART_MANUFACTURER", title: "Dana driveshaft articulation and torsional vibration", revision: "Driveshaft application guidelines, driveline analysis",
    href: "https://www.dana.com/globalassets/resource-library/commercial-vehicle/customer-support/driveshaft-application-guidelines.pdf#page=17",
    applicability: "General relationship between joint geometry and shaft vibration. Design values depend on the installation.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmWheelVibration: {
    sourceType: "OEM", title: "GM wheel and tire road-speed vibration example", revision: "00-03-10-006L",
    href: "https://static.nhtsa.gov/odi/tsbs/2015/MC-10137255-9999.pdf#page=1",
    applicability: "Illustrates evaluating radial force variation on scoped GM cars and light trucks.", use: "PUBLIC_LINK_REFERENCE",
  },
  toyotaRoadCrown: {
    sourceType: "OEM", title: "Toyota road crown and steering pull example", revision: "T-SB-0063-20, June 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10177781-9999.pdf#page=7",
    applicability: "Distinguishes road slope and tire contributions to steering pull for applicable Toyota models.", use: "PUBLIC_LINK_REFERENCE",
  },
  jeepSteeringWander: {
    sourceType: "OEM", title: "Jeep steering wander and play example", revision: "08-003-21 REV. A",
    href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10204406-9999.pdf#page=1",
    applicability: "Scoped example for specified Wrangler and Gladiator vehicles. Steering wander and sustained shake are separate complaints.", use: "PUBLIC_LINK_REFERENCE",
  },
  internationalChassisWander: {
    sourceType: "OEM", title: "International chassis wander and caster example", revision: "September 2023 revision",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10243595-0001.pdf#page=1",
    applicability: "Commercial chassis example. Use the exact vehicle's alignment and play specifications.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmLinkClunk: {
    sourceType: "OEM", title: "GM stabilizer link clunk example", revision: "PIC6276B, September 2017",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10157008-9999.pdf#page=1",
    applicability: "Scoped Camaro, ATS-V, and CTS-V example of similar noise from different suspension areas.", use: "PUBLIC_LINK_REFERENCE",
  },
  vwSpringNoise: {
    sourceType: "OEM", title: "Volkswagen spring and strut perch noise example", revision: "40-19-01, March 2025",
    href: "https://static.nhtsa.gov/odi/tsbs/2025/MC-11016583-0001.pdf#page=1",
    applicability: "Scoped Passat example linking a reproduced bump-related creak to a physical contact finding.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmDelayedEngagement: {
    sourceType: "OEM", title: "GM delayed Drive or Reverse engagement example", revision: "20-NA-187, January 2023",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10230609-0001.pdf#page=2",
    applicability: "Specified GM models and eight-speed transmissions. The example compares engagement timing after a long park.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmShiftTrace: {
    sourceType: "OEM", title: "GM example of comparing transmission scan data during shifts", revision: "20-NA-136, October 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-11010971-0001.pdf#page=5",
    applicability: "Listed low-mileage GM 9T65 vehicles. The signal relationships are illustrative. Operating limits and procedures are configuration-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmFirstUpshift: {
    sourceType: "OEM", title: "GM first-upshift flare and clutch fill example", revision: "16-NA-361, December 2023",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10248703-0001.pdf#page=2",
    applicability: "Listed GM vehicles and eight-speed configurations. First-shift symptom after parking is context outside the bulletin's exact scope.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmConverterShudder: {
    sourceType: "OEM", title: "GM controlled converter-clutch comparison example", revision: "19-NA-121, June 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10163241-9999.pdf#page=2",
    applicability: "Listed vehicles and transmissions. Use the applicable service procedure to interpret matched converter-clutch states.", use: "PUBLIC_LINK_REFERENCE",
  },
  hondaConverterTrace: {
    sourceType: "OEM", title: "Honda converter-clutch shudder scan-data example", revision: "AJA11147, May 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10159517-0001.pdf#page=2",
    applicability: "Honda job aid illustrating relationships among engine, input and output speeds. Use the vehicle-specific service reference.", use: "PUBLIC_LINK_REFERENCE",
  },
  densoStarter: {
    sourceType: "PART_MANUFACTURER", title: "DENSO starter troubleshooting", revision: "Publisher article",
    href: "https://www.denso-am.eu/news/starter-troubleshooting",
    applicability: "General conventional starter-circuit test concepts. Compare results with the actual vehicle’s procedure.", use: "PUBLIC_LINK_REFERENCE",
  },
  delcoCranking: {
    sourceType: "PART_MANUFACTURER", title: "Delco Remy starter cranking diagnostics", revision: "June 2023",
    href: "https://www.delcoremy.com/the-latest/2023/june-2023/tech-tip-diagnosing-starter-cranking-problems",
    applicability: "Illustrates battery and circuit isolation. Use the procedure for the installed battery and starter.", use: "PUBLIC_LINK_REFERENCE",
  },
  densoAlternator: {
    sourceType: "PART_MANUFACTURER", title: "DENSO alternator troubleshooting", revision: "Publisher article",
    href: "https://www.denso-am.eu/news/alternator-troubleshooting",
    applicability: "Illustrates a conventional alternator check under prescribed load and speed. Other architectures require their own procedures.", use: "PUBLIC_LINK_REFERENCE",
  },
  toyotaBattery: {
    sourceType: "OEM", title: "Toyota starting, charging and parasitic draw tests", revision: "QT611B, August 2020",
    href: "https://static.nhtsa.gov/odi/inv/2021/INRD-PE21005-17157.pdf#page=7",
    applicability: "Toyota example of parked-current testing. Follow the specific vehicle’s sleep conditions and limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  asePerformance: {
    sourceType: "TRUSTED_REFERENCE", title: "ASE Automobile Study Guide, Engine Performance", revision: "2025 edition, A8 tasks",
    href: "https://www.ase.com/uploads/ASE_Automobile_Study_Guide_2025_V2.pdf#page=44",
    applicability: "General problem and test categories for vehicles with combustion engines.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmColdMisfire: {
    sourceType: "OEM", title: "GM cold-start misfire diagnostic example", revision: "PIP5201A",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10113340-9999.pdf#page=1",
    applicability: "2012 Chevrolet Volt example of temperature-matched measurements and tracking ignition and injector results. Follow applicable service information for other vehicles.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmInjectorBalance: {
    sourceType: "OEM", title: "GM injector pressure-drop balance example", revision: "N182198000, July 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10163854-9999.pdf#page=3",
    applicability: "Vehicle-specific balance test for the covered 2016–2017 GM models. The reference illustrates a relative pressure-drop criterion. Verify applicability and the current test independently.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  detroitCooling: {
    sourceType: "OEM", title: "Detroit Diesel coolant-loss troubleshooting example", revision: "08 01-17, August 2017",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10189088-9999.pdf#page=5",
    applicability: "Example of tracing coolant loss on the listed Detroit engines. Pressure and procedure depend on vehicle configuration.", use: "PUBLIC_LINK_REFERENCE",
  },
  fordCoolingHold: {
    sourceType: "OEM", title: "Ford cooling-circuit pressure hold example", revision: "17S09-S2, January 2018, Attachment VIII",
    href: "https://static.nhtsa.gov/odi/rcl/2017/RCMN-17V209-1444.pdf#page=66",
    applicability: "Illustrates separate pressure-hold and leak inspection results for the listed recall vehicles. Use the applicable vehicle procedure and limits.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  nissanBrake: {
    sourceType: "OEM", title: "Nissan brake noise, judder, and pedal feel example", revision: "NTB00-033J, March 2023",
    href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10233827-0001.pdf#page=4",
    applicability: "Nissan vehicles covered by NTB00-033J, excluding GT-R. Compare measurements with applicable rotor and hub limits.", use: "PUBLIC_LINK_REFERENCE",
  },
  bmwBrakeGeometry: {
    sourceType: "OEM", title: "BMW brake pulsation and disc geometry example", revision: "SI B34 01 14, February 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2018/MC-10154824-9999.pdf#page=1",
    applicability: "BMW standard-disc example of the relationship between runout and thickness variation. Confirm the actual brake equipment and procedure.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  gmAbsFeedback: {
    sourceType: "OEM", title: "GM unwanted ABS activation example", revision: "05V379, recall instructions",
    href: "https://static.nhtsa.gov/odi/rcl/2005/RCRIT-05V379-9258.PDF#page=2",
    applicability: "Certain GM vehicles in the recall illustrate that wheel-speed sensing can trigger unwanted ABS. The reference does not establish recall applicability or identify a fault on another vehicle.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  mazdaVent: {
    sourceType: "OEM", title: "Mazda uneven vent temperatures example", revision: "07-001/20, January 2020",
    href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10170816-0001.pdf",
    applicability: "Illustrates a zone-control cause for specific 2019–20 Mazda3 configurations and production ranges.", use: "PUBLIC_LINK_REFERENCE",
  },
  hvacTest: {
    sourceType: "OEM", title: "Manufacturer A/C performance test example", revision: "5397/MSB24M33_51_54-501, April 2024",
    href: "https://static.nhtsa.gov/odi/tsbs/2024/MC-10254376-0001.pdf#page=24",
    applicability: "Illustrates controlled vent tests. Use only the current vehicle’s expected values and settings.", use: "PUBLIC_LINK_REFERENCE",
  },
  subaruCoolingPerformance: {
    sourceType: "OEM", title: "Subaru A/C performance interpretation example", revision: "Special Edition TechTIPS, 2019",
    href: "https://static.nhtsa.gov/odi/tsbs/2019/MC-10163004-9999.pdf#page=2",
    applicability: "2018 Impreza example of performance targets that depend on ambient conditions and HVAC configuration. Other configurations require their own specification.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  afdcChargingModes: {
    sourceType: "TRUSTED_REFERENCE", title: "U.S. Department of Energy charging equipment overview", revision: "Public charging infrastructure reference",
    href: "https://afdc.energy.gov/fuels/electricity-stations",
    applicability: "General AC and DC charging distinctions. Confirm which modes the vehicle and connector support.", use: "PUBLIC_LINK_REFERENCE",
  },
  teslaCharge: {
    sourceType: "OEM", title: "Tesla Model Y troubleshooting alerts", revision: "U.S. 2020–24 Model Y manual, CP_a053 and PCS_a073",
    href: "https://www.tesla.com/ownersmanual/2020_2024_modely/en_us/GUID-9A3F0F72-71F4-433D-B68B-0A472A9359DF.html",
    applicability: "Model Y alert and external-equipment example. Alert wording and permitted owner checks are vehicle-specific.", use: "PUBLIC_LINK_REFERENCE",
  },
  gmIsolation: {
    sourceType: "OEM", title: "GM high-voltage isolation and loss of charging example", revision: "21-NA-224, November 2022",
    href: "https://static.nhtsa.gov/odi/tsbs/2022/MC-10227375-0001.pdf#page=1",
    applicability: "Example of multiple causes for a code on specified Chevrolet Volt, Cadillac ELR, Opel Ampera, and Holden Volt configurations. Use exact scope in bulletin.",
    use: "PUBLIC_LINK_REFERENCE",
  },
  pacificaIsolation: {
    sourceType: "OEM", title: "Chrysler Pacifica isolation code interpretation example", revision: "08-043-17 REV. A, June 2017",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10219899-9999.pdf#page=2",
    applicability: "Scoped example in which a vehicle-side fault can also set a battery-side code. Use the bulletin's exact model and build scope.",
    use: "PUBLIC_LINK_REFERENCE",
  },
} as const satisfies Record<string, SourceReference>;

export type Mechanic100SourceId = keyof typeof mechanic100Sources;
