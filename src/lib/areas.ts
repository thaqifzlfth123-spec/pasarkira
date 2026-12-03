export interface Area {
  id: string;
  name: string;
  state: 'KL' | 'Selangor';
  lat: number;
  lng: number;
}

export const AREAS: Area[] = [
  // Kuala Lumpur
  { id: 'klcc', name: 'KLCC', state: 'KL', lat: 3.1579, lng: 101.7116 },
  { id: 'chowkit', name: 'Chow Kit', state: 'KL', lat: 3.1656, lng: 101.6953 },
  { id: 'sentul', name: 'Sentul', state: 'KL', lat: 3.1748, lng: 101.6934 },
  { id: 'setapak', name: 'Setapak', state: 'KL', lat: 3.1907, lng: 101.7190 },
  { id: 'bangsar', name: 'Bangsar', state: 'KL', lat: 3.1290, lng: 101.6710 },
  { id: 'ttdi', name: 'TTDI', state: 'KL', lat: 3.1389, lng: 101.6281 },
  { id: 'kepong', name: 'Kepong', state: 'KL', lat: 3.2110, lng: 101.6370 },
  { id: 'cheras', name: 'Cheras', state: 'KL', lat: 3.0990, lng: 101.7360 },
  // Selangor
  { id: 'pj', name: 'Petaling Jaya', state: 'Selangor', lat: 3.1073, lng: 101.6067 },
  { id: 'subang', name: 'Subang Jaya', state: 'Selangor', lat: 3.0565, lng: 101.5850 },
  { id: 'puchong', name: 'Puchong', state: 'Selangor', lat: 3.0370, lng: 101.6170 },
  { id: 'shahalam', name: 'Shah Alam', state: 'Selangor', lat: 3.0733, lng: 101.5185 },
  { id: 'setiaalam', name: 'Setia Alam', state: 'Selangor', lat: 3.1014, lng: 101.4480 },
  { id: 'klang', name: 'Klang', state: 'Selangor', lat: 3.0449, lng: 101.4456 },
  { id: 'selayang', name: 'Selayang', state: 'Selangor', lat: 3.2432, lng: 101.6655 },
  { id: 'ampang', name: 'Ampang', state: 'Selangor', lat: 3.1490, lng: 101.7610 },
  { id: 'kajang', name: 'Kajang', state: 'Selangor', lat: 2.9927, lng: 101.7909 },
];

export function findArea(id: string): Area | undefined {
  return AREAS.find((a) => a.id === id);
}
