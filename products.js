// ===== Shop settings =====
const CONFIG = {
  telegram: 'Craft_braids',   // Daria's Telegram username (orders arrive here)
  whatsapp: '',               // e.g. '84901234567' — digits only, no +
  instagram: 'craft.braids',
  paypalEmail: '',                       // later: 'kdara4551@gmail.com' when the business PayPal is ready            // Daria's PayPal email — when filled, checkout goes to PayPal
  tryonUrl: 'https://script.google.com/macros/s/AKfycbxmWZYldjwr9hmAU5nOlrNxbsPaXOZ81W9SeM2ySJ3V5G4O3RcpwsFcQ3SLVvvLXbQ/exec',              // AI try-on server (Apps Script web app URL); empty = hidden
  currency: 'USD',
  eurRate: 0.94               // only for showing approximate prices in €
};

// ===== Products =====
// stock: 'in' = in stock, 'mto' = made to order (weeks: '3–4')
// text: per language; missing language falls back to English
const PRODUCTS = [
  {
    id: 'forest-fairy',
    name: 'Forest Fairy Boho Set',
    price: 300, old: 0, isNew: true,
    stock: 'in',
    type: 'DE', pcs: 62, weight: 400, cm: 60, inch: 24,
    tags: ['de', 'boho', 'braids', 'dreads'],
    // colours a client can choose; 'photo' = which combination is on the real photos
    colors: { base: ['copper-brown', 'dark-brown', 'golden-blonde'], accent: ['green', 'red', 'turquoise', 'pink'], photo: { base: 'copper-brown', accent: 'green' } },
    // real/visualised photos for other combinations, e.g. 'dark-brown+red': ['ffdr-1','ffdr-2']
    variantPhotos: {},
    tryonRefs: ['ff-4', 'ff-6'],   // photos of the set WITHOUT a person, for AI try-on
    photos: ['ff-1', 'ff-2', 'ff-3', 'ff-4', 'ff-5', 'ff-6', 'ff-7', 'ff-8'],
    text: {
      en: { desc: 'A dreamy bohemian set inspired by the Forest Fairy aesthetic. Perfect for creating a whimsical, natural boho look with beautiful texture and volume.',
            inside: ['Double Ended (DE) mix', 'Braids & dreadlocks', '62 pieces', 'Total weight: 400 g', 'Length: approximately 24 inches (60 cm)', 'Free worldwide shipping included'] },
      ru: { desc: 'Мечтательный бохо-набор в эстетике «лесной феи». Создаёт сказочный натуральный образ с красивой текстурой и объёмом.',
            inside: ['Двусторонние пряди (DE), микс', 'Косы и дреды', '62 пряди', 'Общий вес: 400 г', 'Длина: около 60 см (24″)', 'Бесплатная доставка по всему миру'] },
      fr: { desc: 'Un set bohème inspiré de l’esthétique « fée de la forêt ». Idéal pour un look boho naturel et féerique, avec une belle texture et du volume.',
            inside: ['Mix double extrémité (DE)', 'Tresses et dreadlocks', '62 pièces', 'Poids total : 400 g', 'Longueur : environ 60 cm (24″)', 'Livraison mondiale offerte'] },
      de: { desc: 'Ein verträumtes Boho-Set im Stil einer Waldfee. Perfekt für einen verspielten, natürlichen Boho-Look mit schöner Textur und Volumen.',
            inside: ['Doppelendiger (DE) Mix', 'Zöpfe & Dreadlocks', '62 Stück', 'Gesamtgewicht: 400 g', 'Länge: ca. 60 cm (24″)', 'Kostenloser weltweiter Versand'] },
      es: { desc: 'Un set bohemio de ensueño inspirado en la estética «hada del bosque». Perfecto para un look boho natural y mágico, con textura y volumen.',
            inside: ['Mezcla doble punta (DE)', 'Trenzas y dreadlocks', '62 piezas', 'Peso total: 400 g', 'Largo: aprox. 60 cm (24″)', 'Envío mundial gratis'] }
    }
  },
  {
    id: 'ivory-green',
    name: 'Creamy Ivory & Green DE Braids',
    price: 190, old: 0, isNew: true,
    stock: 'in',
    type: 'DE', pcs: 56, weight: 440, cm: 65, inch: 26,
    tags: ['de', 'braids'],
    // fixed two-colour set — no colour picker; colours for the AI try-on:
    tryColors: { base: 'creamy ivory', accent: 'natural deep green' },
    tryonRefs: ['ig-3', 'ig-4'],
    photos: ['ig-1', 'ig-2', 'ig-3', 'ig-4', 'ig-5'],
    text: {
      en: { desc: 'Double-ended braids in creamy ivory and natural green — a fresh, soft contrast that looks great on light and dark hair.',
            inside: ['56 double-ended (DE) braids — 112 ends', 'Colours: creamy ivory & natural green', 'Length: approximately 65 cm (26″)', 'Weight: 440 g'] },
      ru: { desc: 'Двусторонние косички в сливочном и природном зелёном — свежий мягкий контраст, красиво смотрится и на светлых, и на тёмных волосах.',
            inside: ['56 двусторонних (DE) кос — 112 концов', 'Цвета: сливочный и природный зелёный', 'Длина: около 65 см (26″)', 'Вес: 440 г'] },
      fr: { desc: 'Tresses double extrémité ivoire crème et vert naturel — un contraste frais et doux, sur cheveux clairs comme foncés.',
            inside: ['56 tresses double extrémité (DE) — 112 extrémités', 'Couleurs : ivoire crème & vert naturel', 'Longueur : environ 65 cm (26″)', 'Poids : 440 g'] },
      de: { desc: 'Doppelendige Zöpfe in Cremeweiß und natürlichem Grün — ein frischer, sanfter Kontrast für helles und dunkles Haar.',
            inside: ['56 doppelendige (DE) Zöpfe — 112 Enden', 'Farben: Cremeweiß & natürliches Grün', 'Länge: ca. 65 cm (26″)', 'Gewicht: 440 g'] },
      es: { desc: 'Trenzas doble punta en marfil cremoso y verde natural — un contraste fresco y suave para pelo claro u oscuro.',
            inside: ['56 trenzas doble punta (DE) — 112 puntas', 'Colores: marfil cremoso y verde natural', 'Largo: aprox. 65 cm (26″)', 'Peso: 440 g'] }
    }
  },
  {
    id: 'black-turquoise',
    name: 'Black & Turquoise Ombré DE Braids',
    price: 180, old: 0, isNew: true,
    stock: 'in',
    type: 'DE', pcs: 51, weight: 380, cm: 55, inch: 22,
    tags: ['de', 'braids'],
    tryColors: { base: 'black', accent: 'bright turquoise blue ombre ends' },
    tryonRefs: ['bt-1', 'bt-2'],
    photos: ['bt-1', 'bt-2', 'bt-3'],
    text: {
      en: { desc: 'Double-ended braids with a bold ombré from black to bright turquoise — a statement look for festivals, summer and every day.',
            inside: ['51 double-ended (DE) braids', 'Ombré: black → bright turquoise', 'Length: approximately 55 cm (22″)', 'Weight: 380 g', 'Free worldwide shipping included'] },
      ru: { desc: 'Двусторонние косы с ярким омбре от чёрного к бирюзовому — смелый образ для фестивалей, лета и каждого дня.',
            inside: ['51 двусторонняя (DE) коса', 'Омбре: чёрный → яркий бирюзовый', 'Длина: около 55 см (22″)', 'Вес: 380 г', 'Доставка по всему миру включена'] },
      fr: { desc: 'Tresses double extrémité en ombré du noir au turquoise vif — un look audacieux pour les festivals, l’été et tous les jours.',
            inside: ['51 tresses double extrémité (DE)', 'Ombré : noir → turquoise vif', 'Longueur : environ 55 cm (22″)', 'Poids : 380 g', 'Livraison mondiale incluse'] },
      de: { desc: 'Doppelendige Zöpfe mit kräftigem Ombré von Schwarz zu leuchtendem Türkis — ein Statement-Look für Festivals, Sommer und Alltag.',
            inside: ['51 doppelendige (DE) Zöpfe', 'Ombré: Schwarz → leuchtendes Türkis', 'Länge: ca. 55 cm (22″)', 'Gewicht: 380 g', 'Weltweiter Versand inklusive'] },
      es: { desc: 'Trenzas doble punta con un ombré atrevido de negro a turquesa intenso — un look llamativo para festivales, verano y el día a día.',
            inside: ['51 trenzas doble punta (DE)', 'Ombré: negro → turquesa intenso', 'Largo: aprox. 55 cm (22″)', 'Peso: 380 g', 'Envío mundial incluido'] }
    }
  },
  {
    id: 'chocolate-boho',
    name: 'Chocolate Boho DE Braids Set',
    price: 190, old: 0, isNew: true,
    stock: 'in',
    type: 'DE', pcs: 56, weight: 430, cm: 65, inch: 26,
    tags: ['de', 'braids', 'boho'],
    tryColors: { base: 'chocolate brown', accent: 'a few strands with thin silver and turquoise bead wraps, wavy curly braids' },
    tryonRefs: ['cb-4'],
    photos: ['cb-1', 'cb-2', 'cb-3', 'cb-4'],
    text: {
      en: { desc: 'Boho double-ended braids set in a rich chocolate brown — classic braids with wavy curls. Full-head set, new and ready for installation.',
            inside: ['56 pieces — double-ended (DE)', 'Colour: chocolate brown', 'Classic braids with wavy curls', 'Length: 65 cm (26″) · Weight: 430 g', 'Full-head set · Reusable', 'Free worldwide shipping included'] },
      ru: { desc: 'Бохо-комплект двусторонних кос в шоколадном оттенке — классические косы с завитыми прядями. Комплект на всю голову, новый, готов к вплетению.',
            inside: ['56 штук — двусторонние (DE)', 'Цвет: шоколадный', 'Классические косы с завитыми прядями', 'Длина: 65 см · Вес: 430 г', 'Комплект на всю голову · Многоразовый', 'Бесплатная доставка по всему миру'] },
      fr: { desc: 'Set bohème de tresses double extrémité brun chocolat — tresses classiques et mèches ondulées. Set pour toute la tête, neuf et prêt à poser.',
            inside: ['56 pièces — double extrémité (DE)', 'Couleur : brun chocolat', 'Tresses classiques et mèches ondulées', 'Longueur : 65 cm · Poids : 430 g', 'Set complet · Réutilisable', 'Livraison mondiale offerte'] },
      de: { desc: 'Boho-Set doppelendiger Zöpfe in sattem Schokobraun — klassische Zöpfe mit welligen Strähnen. Set für den ganzen Kopf, neu und bereit zum Einsetzen.',
            inside: ['56 Stück — doppelendig (DE)', 'Farbe: Schokobraun', 'Klassische Zöpfe mit welligen Strähnen', 'Länge: 65 cm · Gewicht: 430 g', 'Komplettes Set · Wiederverwendbar', 'Kostenloser weltweiter Versand'] },
      es: { desc: 'Set boho de trenzas doble punta en marrón chocolate — trenzas clásicas con mechones ondulados. Set para toda la cabeza, nuevo y listo para colocar.',
            inside: ['56 piezas — doble punta (DE)', 'Color: marrón chocolate', 'Trenzas clásicas con mechones ondulados', 'Largo: 65 cm · Peso: 430 g', 'Set completo · Reutilizable', 'Envío mundial gratis'] }
    }
  },
  {
    id: 'copper-brown-boho',
    name: 'Copper Brown Boho DE Braids',
    price: 170, old: 0, isNew: true,
    stock: 'in',
    type: 'DE', pcs: 50, weight: 370, cm: 50, inch: 20,
    tags: ['de', 'braids', 'boho'],
    tryColors: { base: 'dark brown', accent: 'copper' },
    tryonRefs: ['cp-3', 'cp-4'],
    photos: ['cp-1', 'cp-2', 'cp-3', 'cp-4', 'cp-5'],
    text: {
      en: { desc: 'Boho double-ended braids in dark brown with warm copper strands — classic braids and soft waves for a natural, sun-kissed look.',
            inside: ['50 double-ended (DE) braids — 100 ends', 'Colours: dark brown with copper strands', 'Length: approximately 50 cm (20″)', 'Weight: 370 g'] },
      ru: { desc: 'Бохо-косы двусторонние: тёмно-коричневый с тёплыми медными прядями — классические косы и мягкие волны для естественного «солнечного» образа.',
            inside: ['50 двусторонних (DE) кос — 100 концов', 'Цвет: тёмно-коричневый с медными прядями', 'Длина: около 50 см (20″)', 'Вес: 370 г'] },
      fr: { desc: 'Tresses bohèmes double extrémité brun foncé avec mèches cuivrées — tresses classiques et ondulations douces pour un look naturel et ensoleillé.',
            inside: ['50 tresses double extrémité (DE) — 100 extrémités', 'Couleurs : brun foncé et mèches cuivrées', 'Longueur : environ 50 cm (20″)', 'Poids : 370 g'] },
      de: { desc: 'Boho-Zöpfe doppelendig in Dunkelbraun mit warmen Kupfersträhnen — klassische Zöpfe und sanfte Wellen für einen natürlichen, sonnigen Look.',
            inside: ['50 doppelendige (DE) Zöpfe — 100 Enden', 'Farben: Dunkelbraun mit Kupfersträhnen', 'Länge: ca. 50 cm (20″)', 'Gewicht: 370 g'] },
      es: { desc: 'Trenzas boho doble punta en castaño oscuro con mechones cobrizos — trenzas clásicas y ondas suaves para un look natural y soleado.',
            inside: ['50 trenzas doble punta (DE) — 100 puntas', 'Colores: castaño oscuro con mechones cobrizos', 'Largo: aprox. 50 cm (20″)', 'Peso: 370 g'] }
    }
  }
];

// ===== Colour palette (Daria can add more here) =====
const COLORS = {
  base: {
    'copper-brown':  { hex: ['#5A3324', '#7A4530', '#8E5638'], name: { en: 'Copper brown', ru: 'Медно-коричневый', fr: 'Brun cuivré', de: 'Kupferbraun', es: 'Castaño cobrizo' } },
    'dark-brown':    { hex: ['#2E211B', '#3D2C23', '#4A372B'], name: { en: 'Dark brown', ru: 'Тёмно-коричневый', fr: 'Brun foncé', de: 'Dunkelbraun', es: 'Castaño oscuro' } },
    'golden-blonde': { hex: ['#B98B55', '#CFA66C', '#E0BF8A'], name: { en: 'Warm golden blonde', ru: 'Тёплый золотистый блонд', fr: 'Blond doré chaud', de: 'Warmes Goldblond', es: 'Rubio dorado cálido' } }
  },
  accent: {
    'green':     { hex: ['#5E8C3A', '#86B64E'], name: { en: 'Green', ru: 'Зелёные', fr: 'Vert', de: 'Grün', es: 'Verde' } },
    'red':       { hex: ['#9E2230', '#C23B3B'], name: { en: 'Red', ru: 'Красные', fr: 'Rouge', de: 'Rot', es: 'Rojo' } },
    'turquoise': { hex: ['#1F8C8A', '#3FB8B0'], name: { en: 'Turquoise', ru: 'Бирюзовые', fr: 'Turquoise', de: 'Türkis', es: 'Turquesa' } },
    'pink':      { hex: ['#D86C93', '#EE9BB8'], name: { en: 'Pink', ru: 'Розовые', fr: 'Rose', de: 'Rosa', es: 'Rosa' } }
  }
};

// ===== «Useful» section — filled from Daria's texts; empty = section hidden =====
const GUIDE = {
  schemeImage: '',   // e.g. 'img/scheme.png'
  sections: []       // [{ id:'install', title:{en,ru,...}, items:{en:[...], ru:[...]} }, ...]
};
