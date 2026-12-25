import { BODY_TYPES } from '../../../shared/types';

export const CAR_MODELS_BY_MAKE: Record<string, readonly string[]> = {
  'Maruti Suzuki': [
    'Alto',
    'Alto K10',
    'S-Presso',
    'Celerio',
    'Wagon R',
    'Swift',
    'Dzire',
    'Baleno',
    'Ignis',
    'Fronx',
    'Brezza',
    'Ertiga',
    'Eeco',
  ],
  Hyundai: [
    'Eon',
    'Santro',
    'Grand i10',
    'Grand i10 Nios',
    'Aura',
    'i20',
    'Xcent',
    'Verna',
    'Venue',
    'Exter',
    'Creta',
  ],
  Tata: ['Nano', 'Tiago', 'Tigor', 'Altroz', 'Punch', 'Nexon', 'Harrier'],
  Mahindra: ['Bolero', 'Bolero Neo', 'Scorpio', 'XUV300', 'XUV 3XO', 'XUV500', 'XUV700'],
  Kia: ['Sonet', 'Syros', 'Seltos', 'Carens'],
  Toyota: ['Etios', 'Glanza', 'Urban Cruiser', 'Taisor', 'Innova', 'Innova Crysta'],
  Honda: ['Brio', 'Jazz', 'Amaze', 'City', 'WR-V'],
  Renault: ['Kwid', 'Triber', 'Kiger', 'Duster'],
  Nissan: ['Micra', 'Magnite', 'Kicks'],
  Volkswagen: ['Polo', 'Vento', 'Taigun', 'Virtus'],
  Skoda: ['Fabia', 'Rapid', 'Kushaq', 'Slavia', 'Kylaq'],
  'MG Motor': ['Comet EV', 'Astor', 'Windsor EV'],
  Citroën: ['C3', 'C3 Aircross', 'Basalt'],
  Ford: ['Figo', 'Aspire', 'Freestyle', 'EcoSport'],
  Chevrolet: ['Beat', 'Spark', 'Sail', 'Enjoy'],
  Datsun: ['redi-GO', 'GO', 'GO+'],
};

type BodyType = (typeof BODY_TYPES)[number];

const MODEL_BODY_TYPES_BY_MAKE: Record<string, Record<string, BodyType>> = {
  'Maruti Suzuki': {
    Alto: 'Hatchback',
    'Alto K10': 'Hatchback',
    'S-Presso': 'Hatchback',
    Celerio: 'Hatchback',
    'Wagon R': 'Hatchback',
    Swift: 'Hatchback',
    Dzire: 'Sedan',
    Baleno: 'Hatchback',
    Ignis: 'Hatchback',
    Fronx: 'Compact SUV',
    Brezza: 'Compact SUV',
    Ertiga: 'MUV / MPV',
    Eeco: 'Van',
  },
  Hyundai: {
    Eon: 'Hatchback',
    Santro: 'Hatchback',
    'Grand i10': 'Hatchback',
    'Grand i10 Nios': 'Hatchback',
    Aura: 'Sedan',
    i20: 'Hatchback',
    Xcent: 'Sedan',
    Verna: 'Sedan',
    Venue: 'Compact SUV',
    Exter: 'Compact SUV',
    Creta: 'SUV',
  },
  Tata: {
    Nano: 'Hatchback',
    Tiago: 'Hatchback',
    Tigor: 'Sedan',
    Altroz: 'Hatchback',
    Punch: 'Compact SUV',
    Nexon: 'Compact SUV',
    Harrier: 'SUV',
  },
  Mahindra: {
    Bolero: 'SUV',
    'Bolero Neo': 'SUV',
    Scorpio: 'SUV',
    XUV300: 'Compact SUV',
    'XUV 3XO': 'Compact SUV',
    XUV500: 'SUV',
    XUV700: 'SUV',
  },
  Kia: {
    Sonet: 'Compact SUV',
    Syros: 'Compact SUV',
    Seltos: 'SUV',
    Carens: 'MUV / MPV',
  },
  Toyota: {
    Etios: 'Sedan',
    Glanza: 'Hatchback',
    'Urban Cruiser': 'Compact SUV',
    Taisor: 'Compact SUV',
    Innova: 'MUV / MPV',
    'Innova Crysta': 'MUV / MPV',
  },
  Honda: {
    Brio: 'Hatchback',
    Jazz: 'Hatchback',
    Amaze: 'Sedan',
    City: 'Sedan',
    'WR-V': 'Compact SUV',
  },
  Renault: {
    Kwid: 'Hatchback',
    Triber: 'MUV / MPV',
    Kiger: 'Compact SUV',
    Duster: 'SUV',
  },
  Nissan: {
    Micra: 'Hatchback',
    Magnite: 'Compact SUV',
    Kicks: 'SUV',
  },
  Volkswagen: {
    Polo: 'Hatchback',
    Vento: 'Sedan',
    Taigun: 'SUV',
    Virtus: 'Sedan',
  },
  Skoda: {
    Fabia: 'Hatchback',
    Rapid: 'Sedan',
    Kushaq: 'SUV',
    Slavia: 'Sedan',
    Kylaq: 'Compact SUV',
  },
  'MG Motor': {
    'Comet EV': 'Hatchback',
    Astor: 'SUV',
    'Windsor EV': 'SUV',
  },
  Citroën: {
    C3: 'Hatchback',
    'C3 Aircross': 'SUV',
    Basalt: 'SUV',
  },
  Ford: {
    Figo: 'Hatchback',
    Aspire: 'Sedan',
    Freestyle: 'Compact SUV',
    EcoSport: 'Compact SUV',
  },
  Chevrolet: {
    Beat: 'Hatchback',
    Spark: 'Hatchback',
    Sail: 'Sedan',
    Enjoy: 'MUV / MPV',
  },
  Datsun: {
    'redi-GO': 'Hatchback',
    GO: 'Hatchback',
    'GO+': 'MUV / MPV',
  },
};

export function getCarBodyType(make: string, model: string): BodyType | null {
  const normalise = (value: string) => value.trim().toLocaleLowerCase();
  const catalogMake = Object.keys(MODEL_BODY_TYPES_BY_MAKE).find(
    (candidate) => normalise(candidate) === normalise(make),
  );
  if (!catalogMake) return null;

  const models = MODEL_BODY_TYPES_BY_MAKE[catalogMake];
  const catalogModel = Object.keys(models).find((candidate) => normalise(candidate) === normalise(model));
  return catalogModel ? models[catalogModel] : null;
}

export const CUSTOM_CAR_OPTION = '__custom__';
