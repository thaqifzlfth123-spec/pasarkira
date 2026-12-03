export interface Area {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export const AREAS: Area[] = [
  { id: 'klcc', name: 'KLCC', lat: 3.1579, lng: 101.7116 },
  { id: 'chowkit', name: 'Chow Kit', lat: 3.1656, lng: 101.6953 },
  { id: 'sentul', name: 'Sentul', lat: 3.1748, lng: 101.6934 },
  { id: 'setapak', name: 'Setapak', lat: 3.1907, lng: 101.7190 },
  { id: 'bangsar', name: 'Bangsar', lat: 3.1290, lng: 101.6710 },
  { id: 'kepong', name: 'Kepong', lat: 3.2110, lng: 101.6370 },
  { id: 'cheras', name: 'Cheras', lat: 3.0990, lng: 101.7360 },
  { id: 'ampang', name: 'Ampang', lat: 3.1490, lng: 101.7610 },
  { id: 'pj', name: 'Petaling Jaya', lat: 3.1073, lng: 101.6067 },
  { id: 'subang', name: 'Subang Jaya', lat: 3.0565, lng: 101.5850 },
  { id: 'puchong', name: 'Puchong', lat: 3.0370, lng: 101.6170 },
  { id: 'shahalam', name: 'Shah Alam', lat: 3.0733, lng: 101.5185 },
];

export function findArea(id: string): Area | undefined {
  return AREAS.find((a) => a.id === id);
}