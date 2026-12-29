// The first two digits of the industry code are a NIC division. MCA has used
// two editions of NIC, and the same digits can mean different things in each
// (17 is textiles in one, paper in the other). The CIN does not say which.
// In real records the switch shows up at 2023, so we use the year to choose.

const NIC_2008_FROM = 2023;

const NIC_2004 = {
  '01': 'Agriculture', '02': 'Forestry', '05': 'Fishing', 10: 'Coal mining', 11: 'Oil and gas extraction',
  12: 'Uranium mining', 13: 'Metal ore mining', 14: 'Other mining', 15: 'Food and beverages', 16: 'Tobacco products',
  17: 'Textiles', 18: 'Clothing', 19: 'Leather and footwear', 20: 'Wood products', 21: 'Paper products',
  22: 'Publishing and printing', 23: 'Petroleum products', 24: 'Chemicals', 25: 'Rubber and plastics',
  26: 'Glass, cement and other minerals', 27: 'Basic metals', 28: 'Metal products', 29: 'Machinery',
  30: 'Office and computing machinery', 31: 'Electrical machinery', 32: 'Radio, TV and telecom equipment',
  33: 'Medical and precision instruments', 34: 'Motor vehicles', 35: 'Other transport equipment',
  36: 'Furniture and other manufacturing', 37: 'Recycling', 40: 'Electricity and gas supply', 41: 'Water supply',
  45: 'Construction', 50: 'Sale and repair of motor vehicles', 51: 'Wholesale trade', 52: 'Retail trade',
  55: 'Hotels and restaurants', 60: 'Land transport', 61: 'Water transport', 62: 'Air transport',
  63: 'Transport support and travel agencies', 64: 'Post and telecom', 65: 'Financial services', 66: 'Insurance',
  67: 'Support to financial services', 70: 'Real estate', 71: 'Machinery and equipment rental',
  72: 'Computer services', 73: 'Research and development', 74: 'Other business services',
  75: 'Public administration', 80: 'Education', 85: 'Health and social work', 90: 'Sewage and waste disposal',
  91: 'Membership organisations', 92: 'Recreation, culture and sport', 93: 'Other services',
};

const NIC_2008 = {
  '01': 'Agriculture', '02': 'Forestry', '03': 'Fishing', '05': 'Coal mining', '06': 'Oil and gas extraction',
  '07': 'Metal ore mining', '08': 'Other mining', '09': 'Mining support', 10: 'Food products', 11: 'Beverages',
  12: 'Tobacco products', 13: 'Textiles', 14: 'Clothing', 15: 'Leather and footwear', 16: 'Wood products',
  17: 'Paper products', 18: 'Printing', 19: 'Petroleum products', 20: 'Chemicals', 21: 'Pharmaceuticals',
  22: 'Rubber and plastics', 23: 'Glass, cement and other minerals', 24: 'Basic metals', 25: 'Metal products',
  26: 'Computers and electronics', 27: 'Electrical equipment', 28: 'Machinery', 29: 'Motor vehicles',
  30: 'Other transport equipment', 31: 'Furniture', 32: 'Other manufacturing', 33: 'Machinery repair',
  35: 'Electricity and gas supply', 36: 'Water supply', 37: 'Sewerage', 38: 'Waste and recycling',
  39: 'Pollution clean-up', 41: 'Building construction', 42: 'Civil engineering', 43: 'Specialised construction',
  45: 'Sale and repair of motor vehicles', 46: 'Wholesale trade', 47: 'Retail trade', 49: 'Land transport',
  50: 'Water transport', 51: 'Air transport', 52: 'Warehousing and transport support', 53: 'Postal and courier',
  55: 'Accommodation', 56: 'Food and drink service', 58: 'Publishing', 59: 'Film, TV and music',
  60: 'Broadcasting', 61: 'Telecom', 62: 'Computer programming and consultancy', 63: 'Information services',
  64: 'Financial services', 65: 'Insurance and pensions', 66: 'Support to financial services', 68: 'Real estate',
  69: 'Legal and accounting', 70: 'Management consultancy', 71: 'Architecture and engineering',
  72: 'Scientific research', 73: 'Advertising and market research', 74: 'Other professional services',
  75: 'Veterinary services', 77: 'Rental and leasing', 78: 'Employment services', 79: 'Travel agencies',
  80: 'Security services', 81: 'Building and landscape services', 82: 'Office and business support',
  84: 'Public administration', 85: 'Education', 86: 'Health care', 87: 'Residential care', 88: 'Social work',
  90: 'Arts and entertainment', 91: 'Libraries and museums', 92: 'Gambling and betting', 93: 'Sport and recreation',
  94: 'Membership organisations', 95: 'Repair of household goods', 96: 'Other personal services',
};

/** Best reading of a five-digit industry code. Never a reason to reject a CIN. */
export function readIndustry(code, year) {
  const division = code.slice(0, 2);
  if (code === '99999' || division === '00') return 'Not classified';
  const [first, second] = year >= NIC_2008_FROM ? [NIC_2008, NIC_2004] : [NIC_2004, NIC_2008];
  const name = first[division] ?? second[division];
  return name ? `Likely ${name.charAt(0).toLowerCase()}${name.slice(1)}` : 'Not a code we recognise';
}
