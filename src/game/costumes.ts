export interface CostumeConfig {
  id: string;
  name: string;
  tagline: string;
  price: number;
  colors: {
    sleeve: number;
    vest: number;
    helmet: number;
    visor: number;
    glove: number;
    knuckle: number;
    sleeveCss: string;
    vestCss: string;
    helmetCss: string;
    visorCss: string;
    gloveCss: string;
  };
}

export const COSTUMES: CostumeConfig[] = [
  {
    id: 'standard',
    name: 'Rimbawan Standar',
    tagline: 'Seragam lapangan zaitun standar pasukan garis depan.',
    price: 0,
    colors: {
      sleeve: 0x364932,
      vest: 0x1e293b,
      helmet: 0xd97706,
      visor: 0x38bdf8,
      glove: 0x1b1f23,
      knuckle: 0x343b42,
      sleeveCss: '#364932',
      vestCss: '#1e293b',
      helmetCss: '#d97706',
      visorCss: '#38bdf8',
      gloveCss: '#1b1f23',
    },
  },
  {
    id: 'desert',
    name: 'Gurun Sahara',
    tagline: 'Kamuflase pasir gurun dengan pelindung taktis coyote.',
    price: 150,
    colors: {
      sleeve: 0xa68a64,
      vest: 0x5c4932,
      helmet: 0xd4b483,
      visor: 0xf59e0b,
      glove: 0x3d3022,
      knuckle: 0x7c6346,
      sleeveCss: '#a68a64',
      vestCss: '#5c4932',
      helmetCss: '#d4b483',
      visorCss: '#f59e0b',
      gloveCss: '#3d3022',
    },
  },
  {
    id: 'night_ops',
    name: 'Operasi Malam',
    tagline: 'Baju tempur gelap anti-pantulan dengan visor malam zamrud.',
    price: 250,
    colors: {
      sleeve: 0x1b222c,
      vest: 0x0d1117,
      helmet: 0x334155,
      visor: 0x10b981,
      glove: 0x0f1419,
      knuckle: 0x1e293b,
      sleeveCss: '#1b222c',
      vestCss: '#0d1117',
      helmetCss: '#334155',
      visorCss: '#10b981',
      gloveCss: '#0f1419',
    },
  },
  {
    id: 'arctic',
    name: 'Salju Arktik',
    tagline: 'Seragam musim dingin putih es dengan helm komposit arktik.',
    price: 400,
    colors: {
      sleeve: 0xcbd5e1,
      vest: 0x475569,
      helmet: 0xf1f5f9,
      visor: 0x06b6d4,
      glove: 0x334155,
      knuckle: 0x94a3b8,
      sleeveCss: '#cbd5e1',
      vestCss: '#475569',
      helmetCss: '#f1f5f9',
      visorCss: '#06b6d4',
      gloveCss: '#334155',
    },
  },
  {
    id: 'urban',
    name: 'Serigala Kota',
    tagline: 'Corak abu beton untuk penyergapan di zona taktis.',
    price: 550,
    colors: {
      sleeve: 0x64748b,
      vest: 0x1e293b,
      helmet: 0x94a3b8,
      visor: 0xf43f5e,
      glove: 0x1e293b,
      knuckle: 0x475569,
      sleeveCss: '#64748b',
      vestCss: '#1e293b',
      helmetCss: '#94a3b8',
      visorCss: '#f43f5e',
      gloveCss: '#1e293b',
    },
  },
  {
    id: 'crimson',
    name: 'Baret Merah',
    tagline: 'Seragam elit pasukan serbu cepat berlapis baja merah.',
    price: 750,
    colors: {
      sleeve: 0x7f1d1d,
      vest: 0x271212,
      helmet: 0xdc2626,
      visor: 0xfbbf24,
      glove: 0x241010,
      knuckle: 0x991b1b,
      sleeveCss: '#7f1d1d',
      vestCss: '#271212',
      helmetCss: '#dc2626',
      visorCss: '#fbbf24',
      gloveCss: '#241010',
    },
  },
  {
    id: 'marine',
    name: 'Marinir Samudra',
    tagline: 'Baju operasi amfibi biru laut dengan visor akuatik.',
    price: 950,
    colors: {
      sleeve: 0x1e3a5f,
      vest: 0x0f172a,
      helmet: 0x2563eb,
      visor: 0x22d3ee,
      glove: 0x132033,
      knuckle: 0x1d4ed8,
      sleeveCss: '#1e3a5f',
      vestCss: '#0f172a',
      helmetCss: '#2563eb',
      visorCss: '#22d3ee',
      gloveCss: '#132033',
    },
  },
  {
    id: 'venom',
    name: 'Rimba Venom',
    tagline: 'Kostum penyusup hutan lebat dengan aksen hijau tajam.',
    price: 1200,
    colors: {
      sleeve: 0x1a3a2a,
      vest: 0x111c17,
      helmet: 0x16a34a,
      visor: 0xa3e635,
      glove: 0x111f17,
      knuckle: 0x22c55e,
      sleeveCss: '#1a3a2a',
      vestCss: '#111c17',
      helmetCss: '#16a34a',
      visorCss: '#a3e635',
      gloveCss: '#111f17',
    },
  },
  {
    id: 'gold_guard',
    name: 'Garda Emas',
    tagline: 'Pelindung kehormatan obsidian dengan helm lapis emas.',
    price: 1600,
    colors: {
      sleeve: 0x26211d,
      vest: 0x785116,
      helmet: 0xeab308,
      visor: 0xfde047,
      glove: 0x1c1917,
      knuckle: 0xca8a04,
      sleeveCss: '#26211d',
      vestCss: '#785116',
      helmetCss: '#eab308',
      visorCss: '#fde047',
      gloveCss: '#1c1917',
    },
  },
  {
    id: 'shadow_cmd',
    name: 'Komandan Bayangan',
    tagline: 'Kostum komandan tertinggi berlapis titanium dan visor bara.',
    price: 2200,
    colors: {
      sleeve: 0x18181b,
      vest: 0x27272a,
      helmet: 0x991b1b,
      visor: 0xfb923c,
      glove: 0x09090b,
      knuckle: 0xb91c1c,
      sleeveCss: '#18181b',
      vestCss: '#27272a',
      helmetCss: '#991b1b',
      visorCss: '#fb923c',
      gloveCss: '#09090b',
    },
  },
];

export function getCostumeById(id: string): CostumeConfig {
  return COSTUMES.find((c) => c.id === id) ?? COSTUMES[0];
}
