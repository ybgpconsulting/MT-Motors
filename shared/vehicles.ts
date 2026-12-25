/**
 * Makes and models used by the "Sell your car" dropdowns.
 *
 * This is only a picker for the customer's *own* vehicle — it is not
 * inventory, and it is deliberately kept to the models commonly seen on
 * north-Indian roads so the list stays short and easy to scroll.
 */
export interface VehicleMake {
  make: string;
  models: string[];
}

export const VEHICLE_MAKES: VehicleMake[] = [
  { make: 'Maruti Suzuki', models: ['800', 'Alto', 'Alto K10', 'S-Presso', 'Wagon R', 'Celerio', 'Swift', 'Dzire', 'Baleno', 'Ignis', 'Fronx', 'Brezza', 'Ertiga', 'XL6', 'Grand Vitara', 'Eeco', 'Omni', 'Gypsy', 'Jimny'] },
  { make: 'Hyundai', models: ['Santro', 'i10', 'Grand i10', 'Nios', 'Aura', 'i20', 'Exter', 'Venue', 'Verna', 'Creta', 'Alcazar', 'Tucson'] },
  { make: 'Tata', models: ['Nano', 'Tiago', 'Tigor', 'Altroz', 'Punch', 'Nexon', 'Harrier', 'Safari', 'Indica', 'Indigo', 'Zest', 'Bolt', 'Sumo', 'Hexa'] },
  { make: 'Mahindra', models: ['Bolero', 'Scorpio', 'Scorpio N', 'Thar', 'XUV300', 'XUV500', 'XUV700', 'Marazzo', 'KUV100', 'TUV300', 'Xylo', 'Verito'] },
  { make: 'Honda', models: ['Brio', 'Jazz', 'Amaze', 'City', 'WR-V', 'Elevate', 'Civic', 'Accord', 'CR-V'] },
  { make: 'Toyota', models: ['Etios', 'Liva', 'Glanza', 'Urban Cruiser', 'Innova', 'Innova Crysta', 'Fortuner', 'Yaris', 'Corolla', 'Camry', 'Hilux'] },
  { make: 'Renault', models: ['Kwid', 'Triber', 'Kiger', 'Duster', 'Lodgy', 'Scala'] },
  { make: 'Kia', models: ['Sonet', 'Seltos', 'Carens', 'Carnival', 'EV6'] },
  { make: 'Ford', models: ['Figo', 'Aspire', 'Freestyle', 'EcoSport', 'Fiesta', 'Ikon', 'Endeavour'] },
  { make: 'Volkswagen', models: ['Polo', 'Vento', 'Ameo', 'Taigun', 'Virtus', 'Tiguan'] },
  { make: 'Skoda', models: ['Fabia', 'Rapid', 'Slavia', 'Kushaq', 'Octavia', 'Superb'] },
  { make: 'Chevrolet', models: ['Spark', 'Beat', 'Sail', 'Enjoy', 'Cruze', 'Tavera', 'Captiva'] },
  { make: 'Nissan', models: ['Micra', 'Sunny', 'Terrano', 'Kicks', 'Magnite'] },
  { make: 'Other', models: [] },
];

export function modelsFor(make: string): string[] {
  return VEHICLE_MAKES.find((entry) => entry.make === make)?.models ?? [];
}

/** Select-ready options for a "how much has it been driven" dropdown. */
export const KM_BANDS = [
  '0-20000',
  '20000-40000',
  '40000-60000',
  '60000-80000',
  '80000-100000',
  '100000-999999',
] as const;

export function yearOptions(): number[] {
  const latest = new Date().getFullYear();
  const years: number[] = [];
  for (let year = latest; year >= 1995; year -= 1) years.push(year);
  return years;
}
