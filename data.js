// दर सेटअप (Excel को 'दर सेटअप' Sheet, M10:Q19)
// old = २०५८/५९–२०७२/७३, new = २०७३/७४–२०८३/८४ (रु./वर्गफिट)
// dep = वार्षिक ह्रासकट्टी दर (%), max = अधिकतम अवधि (वर्ष)
const RATES = [
  { name: "काँचो इँटा माटोको जोडाइ", old: 450, new: 600, dep: 3, max: 25 },
  { name: "पाको इँटा माटो जोडाइ", old: 525, new: 750, dep: 2, max: 30 },
  { name: "पाको इँटा सिमेन्ट जोडाइ (व्यावसायिक)", old: 575, new: 1750, dep: 1, max: 70 },
  { name: "पाको इँटा सिमेन्ट जोडाइ", old: 575, new: 1500, dep: 1, max: 70 },
  { name: "पिलर सिस्टम (व्यावसायिक)", old: 635, new: 2200, dep: 0.75, max: 75 },
  { name: "पिलर सिस्टम", old: 635, new: 1800, dep: 0.75, max: 75 },
  { name: "स्टील फ्रेम / प्रिफ्याब / फाइबर (व्यावसायिक)", old: 635, new: 2200, dep: 0.75, max: 75 },
  { name: "स्टील फ्रेम / प्रिफ्याब / फाइबर", old: 635, new: 1800, dep: 0.75, max: 75 },
  { name: "जस्ता / बाँसको टहरा (व्यावसायिक)", old: 525, new: 1750, dep: 2, max: 35 },
  { name: "जस्ता / बाँसको टहरा", old: 525, new: 1500, dep: 2, max: 35 }
];

const FIRST_BUILD_YEAR = 2020;
const FIRST_TAX_YEAR = 2058;
const LAST_YEAR = 2083;
const PENALTY_RATE = 0.15;
const PENALTY_UNTIL = 2081;
const MAX_STRUCTURES = 15;

// वार्षिक शुल्क (रु.)
const USES = { res: "आवासीय", com: "व्यावसायिक", joint: "संयुक्त आवास" };
const ELECTRICITY_FEE = { res: 12, com: 100, joint: 12 };  // प्रति घर
const REGISTRATION_FEE = 10;                               // प्रति वर्ष एक पटक
const JOINT_ENVIRONMENT_FEE = 15000;                       // संयुक्त आवास भवन
// [क्षेत्रफल (वर्गफिट) सम्म, शुल्क]
const ENVIRONMENT_FEES = [[2000, 182], [4000, 360], [6000, 720], [Infinity, 1500]];
const FIRE_FEES = [[3000, 150], [6000, 300], [10000, 600], [20000, 1500], [Infinity, 5000]];
