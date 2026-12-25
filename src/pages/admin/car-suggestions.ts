interface ModelSuggestions {
  firstYear: number;
  variants: readonly string[];
  engines: readonly string[];
}

export const COMMON_COLOURS = ['White', 'Silver', 'Grey', 'Black', 'Red', 'Blue', 'Brown'] as const;

const MODEL_SUGGESTIONS: Record<string, Record<string, ModelSuggestions>> = {
  'Maruti Suzuki': {
    'Alto K10': {
      firstYear: 2010,
      variants: ['LXi', 'VXi', 'VXi+', 'VXi AGS', 'LXi CNG', 'VXi CNG'],
      engines: ['0.8L petrol (older Alto)', '1.0L petrol', '1.0L CNG'],
    },
    'Wagon R': {
      firstYear: 1999,
      variants: ['LXi', 'VXi', 'ZXi', 'LXi CNG', 'VXi CNG', 'VXi AGS', 'ZXi AGS'],
      engines: ['1.0L petrol', '1.0L CNG', '1.2L petrol'],
    },
    Swift: {
      firstYear: 2005,
      variants: ['LXi', 'VXi', 'ZXi', 'ZXi+', 'VXi AMT', 'ZXi AMT', 'VXi CNG', 'VDi', 'ZDi'],
      engines: ['1.2L petrol', '1.2L CNG', '1.3L DDiS diesel (older models)'],
    },
    Dzire: {
      firstYear: 2008,
      variants: ['LXi', 'VXi', 'ZXi', 'ZXi+', 'VXi AMT', 'ZXi AMT', 'VXi CNG', 'VDi', 'ZDi'],
      engines: ['1.2L petrol', '1.2L CNG', '1.3L DDiS diesel (older models)'],
    },
    Baleno: {
      firstYear: 2015,
      variants: ['Sigma', 'Delta', 'Zeta', 'Alpha', 'Delta AMT', 'Zeta AMT', 'Delta CNG', 'Zeta CNG'],
      engines: ['1.2L petrol', '1.2L CNG', '1.3L DDiS diesel (older models)'],
    },
    Ertiga: {
      firstYear: 2012,
      variants: ['LXi', 'VXi', 'ZXi', 'ZXi+', 'VXi CNG', 'ZXi CNG', 'VXi AT', 'ZXi AT'],
      engines: ['1.5L petrol', '1.5L CNG', '1.3L DDiS diesel (older models)'],
    },
    Brezza: {
      firstYear: 2016,
      variants: ['LXi', 'VXi', 'ZXi', 'ZXi+', 'VXi AT', 'ZXi AT', 'LXi CNG', 'VXi CNG'],
      engines: ['1.5L petrol', '1.5L CNG', '1.3L DDiS diesel (older models)'],
    },
  },
  Hyundai: {
    'Grand i10 Nios': {
      firstYear: 2019,
      variants: ['Era', 'Magna', 'Sportz', 'Asta', 'Magna AMT', 'Sportz AMT', 'Magna CNG', 'Sportz CNG'],
      engines: ['1.2L petrol', '1.2L CNG', '1.2L diesel (older Nios models)'],
    },
    Aura: {
      firstYear: 2020,
      variants: ['E', 'S', 'SX', 'SX(O)', 'S AMT', 'SX AMT', 'S CNG', 'SX CNG'],
      engines: ['1.2L petrol', '1.2L CNG', '1.2L diesel (older models)'],
    },
    i20: {
      firstYear: 2008,
      variants: ['Magna', 'Sportz', 'Asta', 'Asta(O)', 'Era', 'Active', 'N Line'],
      engines: ['1.2L petrol', '1.0L turbo petrol', '1.4L diesel (older models)', '1.5L diesel (older models)'],
    },
    Venue: {
      firstYear: 2019,
      variants: ['E', 'S', 'S(O)', 'SX', 'SX(O)', 'S(O) Turbo', 'SX Turbo', 'N Line'],
      engines: ['1.2L petrol', '1.0L turbo petrol', '1.5L diesel'],
    },
    Exter: {
      firstYear: 2023,
      variants: ['EX', 'S', 'S(O)', 'SX', 'SX(O)', 'S CNG', 'SX CNG', 'AMT'],
      engines: ['1.2L petrol', '1.2L CNG'],
    },
    Creta: {
      firstYear: 2015,
      variants: ['E', 'EX', 'S', 'S(O)', 'SX', 'SX(O)', 'E+', 'SX Tech'],
      engines: ['1.5L petrol', '1.5L diesel', '1.4L turbo petrol (older models)', '1.6L petrol/diesel (older models)'],
    },
  },
  Tata: {
    Tiago: {
      firstYear: 2016,
      variants: ['XE', 'XM', 'XT', 'XZ', 'XZ+', 'XTA AMT', 'XZ+ AMT', 'XE CNG', 'XZ CNG'],
      engines: ['1.2L petrol', '1.2L CNG'],
    },
    Tigor: {
      firstYear: 2017,
      variants: ['XE', 'XM', 'XT', 'XZ', 'XZ+', 'XMA AMT', 'XZA+ AMT', 'XM CNG', 'XZ CNG'],
      engines: ['1.2L petrol', '1.2L CNG', '1.05L diesel (older models)'],
    },
    Altroz: {
      firstYear: 2020,
      variants: ['XE', 'XM', 'XT', 'XZ', 'XZ+', 'XT iTurbo', 'XZ iTurbo', 'XE CNG', 'XZ CNG'],
      engines: ['1.2L petrol', '1.2L turbo petrol', '1.2L CNG', '1.5L diesel'],
    },
    Punch: {
      firstYear: 2021,
      variants: ['Pure', 'Adventure', 'Accomplished', 'Creative', 'Pure Rhythm', 'Adventure S', 'Accomplished+'],
      engines: ['1.2L petrol', '1.2L CNG'],
    },
    Nexon: {
      firstYear: 2017,
      variants: ['Smart', 'Pure', 'Creative', 'Fearless', 'XM', 'XZ+', 'XZ+(O)', 'XZA+'],
      engines: ['1.2L turbo petrol', '1.2L CNG', '1.5L diesel'],
    },
  },
  Mahindra: {
    Bolero: {
      firstYear: 2000,
      variants: ['B4', 'B6', 'B6(O)', 'SLE', 'SLX', 'ZLX'],
      engines: ['1.5L mHawk diesel', '2.5L diesel (older models)'],
    },
    'XUV 3XO': {
      firstYear: 2024,
      variants: ['MX1', 'MX2', 'MX2 Pro', 'MX3', 'AX5', 'AX5 L', 'AX7', 'AX7 L'],
      engines: ['1.2L turbo petrol', '1.5L diesel'],
    },
    XUV300: {
      firstYear: 2019,
      variants: ['W4', 'W6', 'W8', 'W8(O)', 'W6 AMT', 'W8 AMT'],
      engines: ['1.2L turbo petrol', '1.5L diesel'],
    },
    Scorpio: {
      firstYear: 2002,
      variants: ['S3', 'S5', 'S7', 'S9', 'S11', 'Classic S', 'Classic S11'],
      engines: ['2.2L mHawk diesel', '2.6L diesel (older models)'],
    },
  },
  Kia: {
    Sonet: {
      firstYear: 2020,
      variants: ['HTE', 'HTK', 'HTK+', 'HTX', 'HTX+', 'GTX+', 'X-Line'],
      engines: ['1.2L petrol', '1.0L turbo petrol', '1.5L diesel'],
    },
    Seltos: {
      firstYear: 2019,
      variants: ['HTE', 'HTK', 'HTK+', 'HTX', 'HTX+', 'GTX+', 'X-Line'],
      engines: ['1.5L petrol', '1.5L turbo petrol', '1.5L diesel', '1.4L turbo petrol (older models)'],
    },
  },
  Toyota: {
    Glanza: {
      firstYear: 2019,
      variants: ['E', 'S', 'G', 'V', 'S AMT', 'G AMT', 'S CNG', 'G CNG'],
      engines: ['1.2L petrol', '1.2L CNG'],
    },
  },
  Honda: {
    Amaze: {
      firstYear: 2013,
      variants: ['E', 'S', 'VX', 'ZX', 'S CVT', 'VX CVT', 'E Diesel', 'S Diesel'],
      engines: ['1.2L petrol', '1.5L diesel (older models)'],
    },
    City: {
      firstYear: 1998,
      variants: ['SV', 'V', 'VX', 'ZX', 'S', 'E', 'V CVT', 'VX CVT'],
      engines: ['1.5L petrol', '1.5L diesel (older models)', '1.3L petrol (older models)'],
    },
  },
  Renault: {
    Kwid: {
      firstYear: 2015,
      variants: ['RXE', 'RXL', 'RXT', 'Climber', 'RXT AMT', 'Climber AMT'],
      engines: ['0.8L petrol', '1.0L petrol'],
    },
    Triber: {
      firstYear: 2019,
      variants: ['RXE', 'RXL', 'RXT', 'RXZ', 'RXT AMT', 'RXZ AMT'],
      engines: ['1.0L petrol'],
    },
    Kiger: {
      firstYear: 2021,
      variants: ['RXE', 'RXL', 'RXT', 'RXZ', 'RXT Turbo', 'RXZ Turbo'],
      engines: ['1.0L petrol', '1.0L turbo petrol'],
    },
  },
  Nissan: {
    Magnite: {
      firstYear: 2020,
      variants: ['Visia', 'Acenta', 'N-Connecta', 'Tekna', 'XL', 'XV', 'XV Premium'],
      engines: ['1.0L petrol', '1.0L turbo petrol'],
    },
  },
};

export function getCarSuggestions(make: string, model: string) {
  const suggestion = MODEL_SUGGESTIONS[make]?.[model];
  if (!suggestion) return null;

  const currentYear = new Date().getFullYear();
  return {
    ...suggestion,
    years: Array.from(
      { length: Math.max(0, currentYear - suggestion.firstYear + 1) },
      (_, index) => String(currentYear - index),
    ),
    colours: COMMON_COLOURS,
  };
}
