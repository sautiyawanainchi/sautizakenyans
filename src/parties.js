// Official Kenyan political party register used by the archive.
// Source: Office of the Registrar of Political Parties (ORPP), latest published
// register as at 30 November 2026 (110 fully registered and 34 provisionally
// registered parties), checked on 25 December 2026. The register also keeps
// known movements and the free-text "Other affiliation" option so existing
// records remain selectable and filterable without rewriting the ledger.

export const PARTY_REGISTER = {
  asOf: '2026-11-30',
  checkedOn: '2026-12-25',
  sourceLabel: 'Office of the Registrar of Political Parties (ORPP)',
  sourceUrl: 'https://orpp.or.ke/fully-registered-political-parties-2/',
  registeredCount: 110,
  provisionalCount: 34
};

export const PARTIES = [
  {"slug": "plp", "name": "People's Liberation Party", "short": "PLP", "code": "001", "status": "registered", "registeredOn": "2012-03-19"},
  {"slug": "nvp", "name": "The National Vision Party", "short": "NVP", "code": "002", "status": "registered", "registeredOn": "2012-03-29"},
  {"slug": "lpk", "name": "Labour Party of Kenya", "short": "LPK", "code": "003", "status": "registered", "registeredOn": "2012-03-29"},
  {"slug": "tdu", "name": "The Democratic Union", "short": "TDU", "code": "005", "status": "registered", "registeredOn": "2012-03-13"},
  {"slug": "pick", "name": "Party of Independent Candidate of Kenya", "short": "PICK", "code": "007", "status": "registered", "registeredOn": "2012-03-29"},
  {"slug": "dep", "name": "Devolution Empowerment Party", "short": "DEP", "code": "008", "status": "registered", "registeredOn": "2012-03-29"},
  {"slug": "knc", "name": "Kenya National Congress", "short": "KNC", "code": "009", "status": "registered", "registeredOn": "2012-04-16"},
  {"slug": "mgp", "name": "Mazingira Green Party", "short": "MGP", "code": "010", "status": "registered", "registeredOn": "2012-04-20"},
  {"slug": "kmm", "name": "Kenya Moja Movement Party", "short": "KMM", "code": "011", "status": "registered", "registeredOn": "2024-05-31"},
  {"slug": "wiper", "name": "Wiper Patriotic Front", "short": "WPF", "code": "012", "status": "registered", "registeredOn": "2025-06-30", "aliases": ["Wiper", "Wiper Democratic Movement", "WDM"], "legacyNames": ["Wiper Democratic Movement"]},
  {"slug": "dp", "name": "Democratic Party of Kenya", "short": "DP", "code": "013", "status": "registered", "registeredOn": "2012-04-25"},
  {"slug": "pnu", "name": "Party of National Unity", "short": "PNU", "code": "014", "status": "registered", "registeredOn": "2012-04-25"},
  {"slug": "uda", "name": "United Democratic Alliance", "short": "UDA", "code": "015", "status": "registered", "registeredOn": "2012-04-25"},
  {"slug": "anp", "name": "Agano National Party", "short": "ANP", "code": "017", "status": "registered", "registeredOn": "2012-04-16"},
  {"slug": "ksc", "name": "Kenya Social Congress", "short": "KSC", "code": "019", "status": "registered", "registeredOn": "2012-04-18"},
  {"slug": "odm", "name": "Orange Democratic Movement", "short": "ODM", "code": "021", "status": "registered", "registeredOn": "2012-04-18"},
  {"slug": "ppk", "name": "People's Party of Kenya", "short": "PPK", "code": "022", "status": "registered", "registeredOn": "2012-05-14"},
  {"slug": "fordkenya", "name": "Forum for Restoration of Democracy-Kenya", "short": "FORD-KENYA", "code": "023", "status": "registered", "registeredOn": "2012-04-20", "aliases": ["Ford Kenya", "Ford-Kenya"]},
  {"slug": "ppok", "name": "Progressive Party of Kenya", "short": "PPOK", "code": "025", "status": "registered", "registeredOn": "2012-04-25"},
  {"slug": "jubilee", "name": "Jubilee Party", "short": "JP", "code": "027", "status": "registered", "registeredOn": "2016-09-09"},
  {"slug": "mdp", "name": "Maendeleo Democratic Party", "short": "MDP", "code": "028", "status": "registered", "registeredOn": "2012-04-25"},
  {"slug": "narc", "name": "National Rainbow Coalition", "short": "NARC", "code": "029", "status": "registered", "registeredOn": "2012-04-27"},
  {"slug": "kadu-asili", "name": "Kenya African Democratic Union-Asili", "short": "KADU-ASILI", "code": "030", "status": "registered", "registeredOn": "2012-04-27"},
  {"slug": "kpp", "name": "Kenya Patriots Party", "short": "KPP", "code": "031", "status": "registered", "registeredOn": "2012-04-27"},
  {"slug": "cpk", "name": "Communist Party of Kenya", "short": "CPK", "code": "032", "status": "registered", "registeredOn": "2012-04-27"},
  {"slug": "kanu", "name": "Kenya African National Union", "short": "KANU", "code": "033", "status": "registered", "registeredOn": "2012-04-27"},
  {"slug": "safina", "name": "Safina Party", "short": "SAFINA", "code": "034", "status": "registered", "registeredOn": "2012-04-27"},
  {"slug": "ccu", "name": "Chama Cha Uzalendo", "short": "CCU", "code": "036", "status": "registered", "registeredOn": "2012-05-08"},
  {"slug": "nap-k", "name": "National Agenda Party of Kenya", "short": "NAP-K", "code": "037", "status": "registered", "registeredOn": "2017-05-08"},
  {"slug": "pep", "name": "People's Empowerment Party", "short": "PEP", "code": "038", "status": "registered", "registeredOn": "2012-05-09"},
  {"slug": "pdp", "name": "Peoples Democratic Party", "short": "PDP", "code": "039", "status": "registered", "registeredOn": "2012-05-09"},
  {"slug": "tnd", "name": "The New Democrats", "short": "TND", "code": "040", "status": "registered", "registeredOn": "2012-05-09"},
  {"slug": "udm", "name": "United Democratic Movement", "short": "UDM", "code": "041", "status": "registered", "registeredOn": "2012-05-10", "legacyNames": ["UDM"]},
  {"slug": "spk", "name": "Shirikisho Party of Kenya", "short": "SPK", "code": "042", "status": "registered", "registeredOn": "2012-05-14"},
  {"slug": "pdu", "name": "Party of Democratic Unity", "short": "PDU", "code": "044", "status": "registered", "registeredOn": "2012-05-14"},
  {"slug": "ump", "name": "Umoja na Maendeleo Party", "short": "UMP", "code": "045", "status": "registered", "registeredOn": "2012-05-21"},
  {"slug": "upia", "name": "United Party of Independent Alliance (UPIA)", "short": "UPIA", "code": "046", "status": "registered", "registeredOn": "2012-05-24"},
  {"slug": "fp", "name": "Farmers Party", "short": "FP", "code": "047", "status": "registered", "registeredOn": "2012-05-24"},
  {"slug": "efp", "name": "Economic Freedom Party", "short": "EFP", "code": "048", "status": "registered", "registeredOn": "2012-05-24"},
  {"slug": "fpk", "name": "Federal Party of Kenya", "short": "FPK", "code": "049", "status": "registered", "registeredOn": "2012-05-24"},
  {"slug": "mp", "name": "Muungano Party", "short": "MP", "code": "050", "status": "registered", "registeredOn": "2012-05-24"},
  {"slug": "tnp", "name": "The National Party", "short": "TNP", "code": "051", "status": "registered", "registeredOn": "2012-05-24"},
  {"slug": "j-mapk", "name": "Jirani Mzalendo Asili Party of Kenya", "short": "J-MAPK", "code": "052", "status": "registered", "registeredOn": "2012-07-12"},
  {"slug": "ccm", "name": "Chama Cha Mashinani", "short": "CCM", "code": "054", "status": "registered", "registeredOn": "2012-07-27"},
  {"slug": "afc", "name": "Alliance for Change", "short": "AFC", "code": "055", "status": "registered", "registeredOn": "2012-10-03"},
  {"slug": "ford", "name": "Forum For Republican Democracy - Asili", "short": "FORD", "code": "056", "status": "registered", "registeredOn": "2012-10-15"},
  {"slug": "rlp", "name": "Republican Liberty Party", "short": "RLP", "code": "058", "status": "registered", "registeredOn": "2012-12-19"},
  {"slug": "rpk", "name": "Roots Party of Kenya", "short": "RPK", "code": "059", "status": "registered", "registeredOn": "2013-01-15"},
  {"slug": "vdp", "name": "Vibrant Democracy Party", "short": "VDP", "code": "060", "status": "registered", "registeredOn": "2012-10-01"},
  {"slug": "upf", "name": "Ubuntu People's Forum", "short": "UPF", "code": "061", "status": "registered", "registeredOn": "2015-06-30"},
  {"slug": "anc", "name": "Amani National Congress", "short": "ANC", "code": "062", "status": "registered", "registeredOn": "2015-07-13"},
  {"slug": "dpk", "name": "Devolution Party of Kenya", "short": "DPK", "code": "063", "status": "registered", "registeredOn": "2015-07-22"},
  {"slug": "udp", "name": "United Democratic Party", "short": "UDP", "code": "064", "status": "registered", "registeredOn": "2016-02-22"},
  {"slug": "krp", "name": "Kenya Reform Party", "short": "KRP", "code": "065", "status": "registered", "registeredOn": "2016-02-22"},
  {"slug": "ptp", "name": "People's Trust Party", "short": "PTP", "code": "066", "status": "registered", "registeredOn": "2016-09-22"},
  {"slug": "mccp", "name": "Maendeleo Chap Chap", "short": "MCCP", "code": "067", "status": "registered", "registeredOn": "2016-09-22"},
  {"slug": "dc", "name": "Democratic Congress", "short": "DC", "code": "068", "status": "registered", "registeredOn": "2016-11-01"},
  {"slug": "ldp", "name": "Liberal Democratic Party", "short": "LDP", "code": "069", "status": "registered", "registeredOn": "2016-11-01"},
  {"slug": "gck", "name": "Green Congress of Kenya", "short": "GCK", "code": "070", "status": "registered", "registeredOn": "2016-11-25"},
  {"slug": "nlp", "name": "National Liberal Party", "short": "NLP", "code": "071", "status": "registered", "registeredOn": "2016-12-07"},
  {"slug": "mdg", "name": "Movement for Democracy and Growth", "short": "MDG", "code": "072", "status": "registered", "registeredOn": "2016-12-07"},
  {"slug": "alp-k", "name": "Alternative Leadership Party Of Kenya", "short": "ALP-K", "code": "073", "status": "registered", "registeredOn": "2016-12-20"},
  {"slug": "up", "name": "Ukweli Party", "short": "UP", "code": "074", "status": "registered", "registeredOn": "2017-01-24"},
  {"slug": "elp", "name": "Empowerment and Liberation Party", "short": "ELP", "code": "075", "status": "registered", "registeredOn": "2017-01-24"},
  {"slug": "take", "name": "Third Way Alliance Kenya", "short": "TAKE", "code": "076", "status": "registered", "registeredOn": "2017-02-20"},
  {"slug": "jfp", "name": "Justice and Freedom Party of Kenya", "short": "JFP", "code": "077", "status": "registered", "registeredOn": "2017-02-22"},
  {"slug": "gddp", "name": "Grand Dream Development Party", "short": "GDDP", "code": "078", "status": "registered", "registeredOn": "2018-08-07"},
  {"slug": "ugm", "name": "United Green Movement", "short": "UGM", "code": "079", "status": "registered", "registeredOn": "2019-06-12"},
  {"slug": "ukw", "name": "Usawa Kwa Wote", "short": "UKW", "code": "080", "status": "registered", "registeredOn": "2019-06-17"},
  {"slug": "upa", "name": "United Progressive Alliance", "short": "UPA", "code": "081", "status": "registered", "registeredOn": "2020-03-06"},
  {"slug": "tsp", "name": "The Service Party", "short": "TSP", "code": "082", "status": "registered", "registeredOn": "2020-06-05"},
  {"slug": "nopeu", "name": "National Ordinary People Empowerment", "short": "NOPEU", "code": "083", "status": "registered", "registeredOn": "2020-06-05"},
  {"slug": "nra", "name": "Union National Reconstruction Alliance", "short": "NRA", "code": "084", "status": "registered", "registeredOn": "2021-02-02"},
  {"slug": "dap-k", "name": "Democratic Action Party- Kenya", "short": "DAP-K", "code": "085", "status": "registered", "registeredOn": "2021-05-17"},
  {"slug": "ppd", "name": "Party for Peace and Development", "short": "PPD", "code": "086", "status": "registered", "registeredOn": "2021-07-21"},
  {"slug": "kazi", "name": "Chama Cha Kazi", "short": "Kazi", "code": "087", "status": "registered", "registeredOn": "2021-08-17"},
  {"slug": "jibebe", "name": "Tujibebe Wakenya Party", "short": "JIBEBE", "code": "088", "status": "registered", "registeredOn": "2021-10-12"},
  {"slug": "kup", "name": "Kenya Union Party", "short": "KUP", "code": "089", "status": "registered", "registeredOn": "2021-10-12"},
  {"slug": "dna", "name": "Democratic National Alliance Party", "short": "DNA", "code": "090", "status": "registered", "registeredOn": "2021-10-15"},
  {"slug": "paa", "name": "Pamoja African Alliance", "short": "PAA", "code": "091", "status": "registered", "registeredOn": "2021-10-18"},
  {"slug": "mapk", "name": "Mabadiliko Party of Kenya", "short": "MAPK", "code": "092", "status": "registered", "registeredOn": "2021-10-12"},
  {"slug": "epp", "name": "Entrust Pioneer Party", "short": "EPP", "code": "093", "status": "registered", "registeredOn": "2021-10-18"},
  {"slug": "pgp", "name": "Party for Growth and Prosperity", "short": "PGP", "code": "094", "status": "registered", "registeredOn": "2021-12-08"},
  {"slug": "gtap", "name": "Green Thinking Action Party", "short": "GTAP", "code": "095", "status": "registered", "registeredOn": "2021-10-18"},
  {"slug": "grassroot", "name": "Grassroots Development Party", "short": "GRASSROOT", "code": "096", "status": "registered", "registeredOn": "2026-07-29"},
  {"slug": "ucp", "name": "Unified Change Party", "short": "UCP", "code": "097", "status": "registered", "registeredOn": "2021-10-18"},
  {"slug": "uup", "name": "Universal Unity Party", "short": "UUP", "code": "098", "status": "registered", "registeredOn": "2022-03-16"},
  {"slug": "cymk", "name": "Chama ya Mapatano of Kenya", "short": "CYMK", "code": "099", "status": "registered", "registeredOn": "2022-03-16"},
  {"slug": "tep", "name": "The Equitable Party", "short": "TEP", "code": "100", "status": "registered", "registeredOn": "2022-03-25"},
  {"slug": "azimio", "name": "Azimio la Umoja One Kenya Coalition Party", "short": "Azimio", "code": "101", "status": "registered", "registeredOn": "2022-04-21"},
  {"slug": "twap", "name": "The We Alliance Party", "short": "TWAP", "code": "102", "status": "registered", "registeredOn": "2025-02-03"},
  {"slug": "dcp", "name": "Democracy for the Citizens Party", "short": "DCP", "code": "103", "status": "registered", "registeredOn": "2025-02-03"},
  {"slug": "nedp", "name": "National Economic Development Party", "short": "NEDP", "code": "104", "status": "registered", "registeredOn": "2025-11-19"},
  {"slug": "pm", "name": "People's Renaissance Movement", "short": "PM", "code": "105", "status": "registered", "registeredOn": "2026-04-13"},
  {"slug": "kug", "name": "Kenya United Generation Party", "short": "KUG", "code": "106", "status": "registered", "registeredOn": "2026-04-17"},
  {"slug": "pfrd", "name": "Peoples' Forum for Rebuilding Democracy", "short": "PFRD", "code": "107", "status": "registered", "registeredOn": "2026-04-17"},
  {"slug": "mup", "name": "Msingi wa Utaifa", "short": "MUP", "code": "108", "status": "registered", "registeredOn": "2026-04-17"},
  {"slug": "upm", "name": "United Patriotic Movement", "short": "UPM", "code": "109", "status": "registered", "registeredOn": "2026-06-26"},
  {"slug": "feda", "name": "Forum for Economic Development Agenda", "short": "FEDA", "code": "110", "status": "registered", "registeredOn": "2026-08-14"},
  {"slug": "np", "name": "Nationalists Patriotic Party", "short": "NP", "code": "0111", "status": "registered", "registeredOn": "2026-09-22"},
  {"slug": "vida", "name": "Vision for Development Alliance", "short": "VIDA", "code": "0112", "status": "registered", "registeredOn": "2026-09-22"},
  {"slug": "fop", "name": "Freedom and Opportunity Party", "short": "FOP", "code": "0113", "status": "registered", "registeredOn": "2026-10-09"},
  {"slug": "iup", "name": "Imarisha Uchumi Party", "short": "IUP", "code": "0114", "status": "registered", "registeredOn": "2026-10-12"},
  {"slug": "mmp", "name": "Mwongozo Mpya Party", "short": "MMP", "code": "0115", "status": "registered", "registeredOn": "2026-10-13"},
  {"slug": "fkp", "name": "Forward Kenya Party", "short": "FKP", "code": "0116", "status": "registered", "registeredOn": "2026-10-14"},
  {"slug": "usap", "name": "United Super Alliance Party", "short": "USAP", "code": "0117", "status": "registered", "registeredOn": "2026-10-14"},
  {"slug": "ppp", "name": "People's Prosperity Party", "short": "PPP", "code": "0118", "status": "registered", "registeredOn": "2026-10-14"},
  {"slug": "mkdp", "name": "Mkenya Daima Party", "short": "MKDP", "code": "0119", "status": "registered", "registeredOn": "2026-11-18"},
  {"slug": "unc", "name": "United National Congress", "short": "UNC", "code": "0120", "status": "registered", "registeredOn": "2026-11-25"},
  {"slug": "kap", "name": "Kenya Ahadi Party", "short": "KAP", "code": "0121", "status": "registered", "registeredOn": "2026-11-25"},
  {"slug": "kdc", "name": "Kenya Democracy for Change", "short": "KDC", "code": "0109", "status": "provisional", "registeredOn": "2025-03-28"},
  {"slug": "voices", "name": "Forty-Seven Voices of Kenya Congress Party", "short": "VOICES", "code": "0121", "status": "provisional", "registeredOn": "2025-06-26"},
  {"slug": "kgp", "name": "Kenya Great Party", "short": "KGP", "code": "0143", "status": "provisional", "registeredOn": "2026-03-27"},
  {"slug": "tfp", "name": "The Future Party", "short": "TFP", "code": "0144", "status": "provisional", "registeredOn": "2026-03-27"},
  {"slug": "ntp", "name": "National Transformation Party", "short": "NTP", "code": "0146", "status": "provisional", "registeredOn": "2026-03-27"},
  {"slug": "nfd", "name": "National Forum for Equity and Development", "short": "NFD", "code": "0147", "status": "provisional", "registeredOn": "2026-03-27"},
  {"slug": "cod-k", "name": "Conservation of Democracy in Kenya", "short": "COD-K", "code": "0148", "status": "provisional", "registeredOn": "2026-04-15"},
  {"slug": "pec", "name": "People Centred Party", "short": "PEC", "code": "0149", "status": "provisional", "registeredOn": "2026-04-09"},
  {"slug": "prm", "name": "Peoples Reformation Movement", "short": "PRM", "code": "0150", "status": "provisional", "registeredOn": "2026-04-09"},
  {"slug": "ada", "name": "Alliance for Democratic Association", "short": "ADA", "code": "0151", "status": "provisional", "registeredOn": "2026-05-12"},
  {"slug": "psp-k", "name": "Peoples Salvation Party of Kenya", "short": "PSP-K", "code": "0153", "status": "provisional", "registeredOn": "2026-06-26"},
  {"slug": "ncp", "name": "Neema Congress Party", "short": "NCP", "code": "0154", "status": "provisional", "registeredOn": "2026-06-26"},
  {"slug": "onm", "name": "One Nation Movement", "short": "ONM", "code": "0155", "status": "provisional", "registeredOn": "2026-06-26"},
  {"slug": "face", "name": "New Face Party of Kenya", "short": "FACE", "code": "0156", "status": "provisional", "registeredOn": "2026-06-26"},
  {"slug": "sfup", "name": "Shikana Frontliners for Unity Party", "short": "SFUP", "code": "0157", "status": "provisional", "registeredOn": "2026-06-26"},
  {"slug": "nfp", "name": "National Forum Party", "short": "NFP", "code": "0158", "status": "provisional", "registeredOn": "2026-06-26"},
  {"slug": "nip", "name": "National Integration Party", "short": "NIP", "code": "0160", "status": "provisional", "registeredOn": "2026-06-26"},
  {"slug": "ukp", "name": "Ufanisi Kenya Party", "short": "UKP", "code": "0161", "status": "provisional", "registeredOn": "2026-07-06"},
  {"slug": "cap-k", "name": "Clean alliance Party of Kenya", "short": "CAP-K", "code": "0162", "status": "provisional", "registeredOn": "2026-07-16"},
  {"slug": "repa", "name": "Reformed Patriotic Democrats", "short": "REPA", "code": "0164", "status": "provisional", "registeredOn": "2026-07-30"},
  {"slug": "cud", "name": "Chama cha Undugu na Demokrasia", "short": "CUD", "code": "0165", "status": "provisional", "registeredOn": "2026-07-30"},
  {"slug": "app", "name": "Alliance for Peoples Progress", "short": "APP", "code": "0166", "status": "provisional", "registeredOn": "2026-08-17"},
  {"slug": "atp", "name": "Accountability and Transparency Party", "short": "ATP", "code": "0167", "status": "provisional", "registeredOn": "2026-08-31"},
  {"slug": "ujenzi", "name": "Chama cha Ujenzi", "short": "UJENZI", "code": "0168", "status": "provisional", "registeredOn": "2026-09-08"},
  {"slug": "dek", "name": "Democratic Development Party", "short": "DEK", "code": "0169", "status": "provisional", "registeredOn": "2026-09-22"},
  {"slug": "kelmo", "name": "Kenya Liberation Movement", "short": "KELMO", "code": "0170", "status": "provisional", "registeredOn": "2026-09-22"},
  {"slug": "musa", "name": "Movement United for Super Action", "short": "MUSA", "code": "0171", "status": "provisional", "registeredOn": "2026-10-05"},
  {"slug": "humanist", "name": "Humanist Party of Kenya", "short": "HUMANIST", "code": "0172", "status": "provisional", "registeredOn": "2026-10-05"},
  {"slug": "cada", "name": "Citizens Alliance for Democratic Affairs", "short": "CADA", "code": "0173", "status": "provisional", "registeredOn": "2026-10-05"},
  {"slug": "pesa", "name": "Party for Economic and Social Advancement", "short": "PESA", "code": "0174", "status": "provisional", "registeredOn": "2026-10-14"},
  {"slug": "epa", "name": "Economic Patriotic Alliance", "short": "EPA", "code": "0175", "status": "provisional", "registeredOn": "2026-10-14"},
  {"slug": "cipa", "name": "Civic Progress Party", "short": "CIPA", "code": "0176", "status": "provisional", "registeredOn": "2026-10-30"},
  {"slug": "poa", "name": "Party of Action", "short": "POA", "code": "0177", "status": "provisional", "registeredOn": "2026-11-24"},
  {"slug": "gldm", "name": "Good Life Democratic Movement", "short": "GLDM", "code": "0178", "status": "provisional", "registeredOn": "2026-11-26"},
  {"slug": "linda-mwananchi", "name": "Linda Mwananchi Movement", "short": "LMM", "code": null, "status": "movement", "registeredOn": null, "aliases": ["LMM", "Linda Mwananchi"], "legacyNames": ["Linda Mwananchi Movement", "Linda Mwananchi Movement (LMM)"]},
  {"slug": "independent", "name": "Independent", "short": "Independent", "code": null, "status": "independent", "registeredOn": null},
  {"slug": "other", "name": "Other affiliation", "short": "Other", "code": null, "status": "other", "registeredOn": null},
];

const PARTY_BY_SLUG = new Map(PARTIES.map((party) => [party.slug, party]));

export function getParty(slug) {
  return PARTY_BY_SLUG.get(slug) || null;
}

export function legacyPartyNames(slug) {
  const party = PARTY_BY_SLUG.get(slug);
  return party && Array.isArray(party.legacyNames) ? party.legacyNames : [];
}

function uniquePartyLabels(labels) {
  const seen = new Set();
  const unique = [];
  for (const label of labels) {
    const text = String(label || '').trim();
    const key = text.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(text);
  }
  return unique;
}

function partyLabels(party) {
  return uniquePartyLabels([
    party.name,
    party.short,
    ...(party.aliases || []),
    ...(party.legacyNames || [])
  ]);
}

export function affiliationLabels(slug) {
  const party = PARTY_BY_SLUG.get(slug);
  return party ? partyLabels(party) : [];
}

const KNOWN_AFFILIATION_LABELS = uniquePartyLabels(
  PARTIES.filter((party) => party.slug !== 'other').flatMap((party) => partyLabels(party))
);

export function knownAffiliationLabels() {
  return [...KNOWN_AFFILIATION_LABELS];
}

const AFFILIATION_INDEX = new Map();
for (const party of PARTIES) {
  if (party.slug === 'other') continue;
  for (const label of partyLabels(party)) {
    const key = label.toLowerCase();
    if (!AFFILIATION_INDEX.has(key)) AFFILIATION_INDEX.set(key, party.slug);
  }
}

export function affiliationKey(partySlug, partyName) {
  if (partySlug && partySlug !== 'other') return partySlug;
  const key = String(partyName || '').trim().toLowerCase();
  if (key && AFFILIATION_INDEX.has(key)) return AFFILIATION_INDEX.get(key);
  return `other:${key}`;
}

export function publicParty(party) {
  const payload = {
    slug: party.slug,
    name: party.name,
    short: party.short,
    code: party.code,
    status: party.status,
    registeredOn: party.registeredOn
  };
  if (party.aliases && party.aliases.length) payload.aliases = [...party.aliases];
  if (party.legacyNames && party.legacyNames.length) payload.legacyNames = [...party.legacyNames];
  return payload;
}
