import { Product, StoreNote } from '../types/commerce';
import type { Language } from '../i18n/translations';

export const HERO_IMAGE_URL = '/src/assets/images/hero_luxury_showcase_1798397369749.jpg';

export const SEED_PRODUCTS: Product[] = [
  {
    id: 'salaty-headphones-01',
    title: 'سماعة أثير اللاسلكية برو',
    brand: 'أثير صوتيات',
    category: 'electronics',
    price: 375_000,
    compareAtPrice: 445_000,
    stock: 18,
    imageUrl: '/src/assets/images/prod_headphones_1798397370007.jpg',
    description:
      'سماعة رأس لاسلكية بهيكل من الألمنيوم المصقول ووسائد جلدية ناعمة، مع عزل ضوضاء تكيفي يمتد حتى 48 ساعة عمل وصوت استوديو متوازن.',
    specs: ['عزل ضوضاء هجين ANC حتى 42dB', 'بطارية 48 ساعة مع شحن سريع USB-C', 'اتصال مزدوج Bluetooth 5.4', 'وسائد جلدية قابلة للاستبدال'],
    variants: ['أسود أوبسيديان', 'شامبانيا مطفي'],
    rating: 4.9,
    reviewCount: 128,
    featured: true,
    sellerUid: 'salaty-official',
    sellerName: 'IQ Core الرسمي',
    sku: 'IQ-AUD-101',
  },
  {
    id: 'salaty-espresso-02',
    title: 'آلة إسبريسو نورد باريستا',
    brand: 'نورد كوفي',
    category: 'coffee',
    price: 610_000,
    compareAtPrice: 680_000,
    stock: 9,
    imageUrl: '/src/assets/images/prod_espresso_maker_1798397369728.jpg',
    description:
      'ماكينة إسبريسو منزلية بضغط ثابت 9 بار ومقبض بورتافلتر من خشب الجوز، لاستخلاص بكريمة غنية وتبخير حليب ناعم للمنزل والمكتب.',
    specs: ['غلاية فولاذية بنظام تحكم PID', 'مؤشر ضغط وحرارة ميكانيكي مزدوج', 'بورتافلتر 58 ملم بمقبض جوز', 'خزان مياه قابل للإزالة 1.8 لتر'],
    variants: ['أسود مطفي / جوز'],
    rating: 4.8,
    reviewCount: 94,
    featured: true,
    sellerUid: 'salaty-official',
    sellerName: 'IQ Core الرسمي',
    sku: 'IQ-COF-204',
  },
  {
    id: 'salaty-watch-03',
    title: 'ساعة أورا الزمردية الأوتوماتيكية',
    brand: 'أورا جنيف',
    category: 'watches',
    price: 810_000,
    compareAtPrice: 925_000,
    stock: 6,
    imageUrl: '/src/assets/images/prod_mechanical_watch_1798397371498.jpg',
    description:
      'ساعة ميكانيكية أوتوماتيكية بميناء زمردي متدرج وزجاج ياقوتي مقاوم للخدش، مع حزام جلد طبيعي مخيط بعناية.',
    specs: ['حركة ميكانيكية أوتوماتيكية 28,800 نبضة', 'زجاج ياقوتي بطبقة مضادة للانعكاس', 'مقاومة للماء حتى عمق 100 متر', 'حزام جلد إيطالي بعرض 20 ملم'],
    variants: ['زمردي / جلد كونياك', 'زمردي / فولاذ مصقول'],
    rating: 5.0,
    reviewCount: 71,
    featured: true,
    sellerUid: 'salaty-official',
    sellerName: 'IQ Core الرسمي',
    sku: 'IQ-WTC-309',
  },
  {
    id: 'salaty-bag-04',
    title: 'حقيبة السفر الجلدية الفاخرة',
    brand: 'مدار للجلديات',
    category: 'leather',
    price: 320_000,
    stock: 14,
    imageUrl: '/src/assets/images/prod_leather_bag_1798397370891.jpg',
    description:
      'حقيبة سفر أسبوعية مصنوعة يدوياً من الجلد الطبيعي كامل الحبيبات بلون الكونياك، مزودة بسحابات معدنية وحزام كتف قابل للفصل.',
    specs: ['جلد طبيعي كامل الحبيبات 100%', 'سحابات YKK معدنية متينة', 'جيب داخلي مبطن لحاسوب 16 بوصة', 'مناسبة كمقصورة سفر للطائرات'],
    variants: ['كونياك داكن', 'بني إسبريسو'],
    rating: 4.9,
    reviewCount: 83,
    featured: false,
    sellerUid: 'salaty-official',
    sellerName: 'IQ Core الرسمي',
    sku: 'IQ-LTH-412',
  },
  {
    id: 'salaty-lamp-05',
    title: 'مصباح طاولة خزفي منحوت',
    brand: 'أصل للديكور',
    category: 'lighting',
    price: 180_000,
    compareAtPrice: 215_000,
    stock: 22,
    imageUrl: '/src/assets/images/prod_ceramic_lamp_1798397371536.jpg',
    description:
      'مصباح طاولة بقاعدة خزفية مضلعة بلون عاجي مطفي وغطاء كتان طبيعي ينشر إضاءة دافئة ومريحة للغرف ومساحات العمل.',
    specs: ['قاعدة خزف مشوي يدوياً', 'غطاء كتان طبيعي ناعم', 'مفتاح تخفيت ضوء تدريجي', 'يدعم لمبات E27 الموفرة للطاقة'],
    variants: ['عاجي / كتان طبيعي'],
    rating: 4.7,
    reviewCount: 56,
    featured: false,
    sellerUid: 'salaty-official',
    sellerName: 'IQ Core الرسمي',
    sku: 'IQ-LGT-508',
  },
  {
    id: 'salaty-desk-set-06',
    title: 'مجموعة المكتب التنفيذي المختارة',
    brand: 'IQ Core كولكشن',
    category: 'home',
    price: 515_000,
    compareAtPrice: 600_000,
    stock: 7,
    imageUrl: '/src/assets/images/hero_luxury_showcase_1798397369749.jpg',
    description:
      'تشكيلة متكاملة للمكتب تجمع مصباح النحاس اللاسلكي، محفظة الجلد الطبيعي المخيط، وحامل الساعة المعدني ضمن صندوق إهداء رسمي.',
    specs: ['مصباح مكتب نحاسي ببطارية قابلة للشحن', 'محفظة جلدية نحيفة بـ 6 جيوب', 'حامل ساعة معدني بقاعدة متزنة', 'تغليف هدايا رسمي جاهز للإهداء'],
    variants: ['طقم نحاسي متكامل'],
    rating: 4.9,
    reviewCount: 47,
    featured: false,
    sellerUid: 'salaty-official',
    sellerName: 'IQ Core الرسمي',
    sku: 'IQ-HOM-601',
  },
];

export const SEED_IQD_PRICE_MAP: Record<string, { price: number; compareAtPrice?: number }> =
  Object.fromEntries(
    SEED_PRODUCTS.map((p) => [p.id, { price: p.price, compareAtPrice: p.compareAtPrice }]),
  );

const ENGLISH_OVERRIDES: Record<
  string,
  Pick<Product, 'title' | 'brand' | 'description' | 'specs' | 'variants' | 'sellerName'>
> = {
  'salaty-headphones-01': {
    title: 'Aether Wireless Studio Headphones',
    brand: 'Aether Audio',
    description:
      'Brushed aluminum and soft leather over-ear headphones featuring adaptive noise cancellation, 48-hour battery life, and balanced studio acoustics.',
    specs: ['Hybrid ANC up to 42dB', '48-hour battery with fast USB-C charging', 'Multipoint Bluetooth 5.4', 'Replaceable leather ear cushions'],
    variants: ['Obsidian Black', 'Matte Champagne'],
    sellerName: 'IQ Core Official',
  },
  'salaty-espresso-02': {
    title: 'Nord Barista Espresso Machine',
    brand: 'Nord Coffee',
    description:
      'Compact matte black espresso machine with 9-bar extraction, walnut portafilter handle, and dual analog gauges for cafe-grade milk steaming.',
    specs: ['PID-regulated stainless steel boiler', 'Dual pressure & temperature gauges', '58mm walnut portafilter', 'Removable 1.8L water reservoir'],
    variants: ['Matte Black / Walnut'],
    sellerName: 'IQ Core Official',
  },
  'salaty-watch-03': {
    title: 'Aura Emerald Automatic Watch',
    brand: 'Aura Geneva',
    description:
      'Mechanical automatic wristwatch featuring a sunburst forest emerald dial, sapphire crystal, and hand-stitched full-grain cognac strap.',
    specs: ['Automatic 28,800 vph movement', 'Anti-reflective sapphire crystal', '100m water resistance', '20mm Italian leather strap'],
    variants: ['Emerald / Cognac Leather', 'Emerald / Brushed Steel'],
    sellerName: 'IQ Core Official',
  },
  'salaty-bag-04': {
    title: 'Cognac Full-Grain Weekender',
    brand: 'Madar Leather',
    description:
      'Handcrafted travel duffle made from full-grain cognac leather with brushed brass hardware, structured handles, and a detachable shoulder strap.',
    specs: ['100% full-grain cowhide leather', 'Solid brass YKK zippers', 'Padded 16-inch laptop sleeve', 'Cabin-friendly carry-on sizing'],
    variants: ['Dark Cognac', 'Espresso Brown'],
    sellerName: 'IQ Core Official',
  },
  'salaty-lamp-05': {
    title: 'Fluted Ceramic Table Lamp',
    brand: 'Asl Interiors',
    description:
      'Architectural matte ivory ceramic lamp paired with a tailored natural linen shade that casts soft, ambient illumination.',
    specs: ['Hand-fired fluted ceramic base', 'Natural woven linen drum shade', 'Integrated smooth rotary dimmer', 'Standard E27 LED compatible'],
    variants: ['Ivory / Natural Linen'],
    sellerName: 'IQ Core Official',
  },
  'salaty-desk-set-06': {
    title: 'Executive Desk Essentials Set',
    brand: 'IQ Core Collection',
    description:
      'Curated desk pairing combining a cordless brushed brass lamp, slim stitched leather wallet, and solid steel watch stand in gift packaging.',
    specs: ['Rechargeable brushed brass desk lamp', '6-slot full-grain leather billfold', 'Balanced metal watch stand', 'Signature presentation box'],
    variants: ['Complete Brass Edition'],
    sellerName: 'IQ Core Official',
  },
};

export function getLocalizedProduct(product: Product, lang: Language): Product {
  const base =
    SEED_IQD_PRICE_MAP[product.id] && product.price < 2_000
      ? {
          ...product,
          price: SEED_IQD_PRICE_MAP[product.id].price,
          compareAtPrice: SEED_IQD_PRICE_MAP[product.id].compareAtPrice,
        }
      : product;

  if (lang === 'en' && ENGLISH_OVERRIDES[product.id]) {
    return { ...base, ...ENGLISH_OVERRIDES[product.id] };
  }
  return base;
}

export const DEFAULT_LOCAL_NOTES: StoreNote[] = [
  {
    id: 'note-welcome-shopping',
    ownerUid: 'local',
    title: 'قائمة مشتريات المنزل والمكتب',
    body: 'مقارنة الأسعار بالدينار العراقي وتجهيز الطلب قبل نهاية الأسبوع للاستفادة من التوصيل المجاني فوق 200,000 د.ع.',
    checklist: [
      { id: 'chk-1', text: 'مراجعة مواصفات آلة إسبريسو نورد', checked: true },
      { id: 'chk-2', text: 'تطبيق كود الخصم SALATY10 في السلة', checked: false },
      { id: 'chk-3', text: 'تأكيد المحافظة والعنوان وأقرب نقطة دالة', checked: false },
    ],
    category: 'shopping',
    pinned: true,
    updatedAtMs: Date.now() - 3600000,
  },
];

export const CUSTOMER_STORIES_I18N = {
  ar: [
    {
      quote:
        'وصلت السماعة إلى الكرادة بنفس اليوم بتغليف ممتاز وسعر واضح بالدينار العراقي بدون أي رسوم مفاجئة.',
      author: 'طارق العبيدي',
      role: 'مهندس صوتيات · بغداد',
    },
    {
      quote:
        'إضافة منتجاتي ومتابعة الطلبات الواردة من أربيل والمحافظات صارت أسهل بكثير، الواجهة واضحة وهادئة.',
      author: 'نور الهدى كريم',
      role: 'صاحبة متجر مختص · أربيل',
    },
    {
      quote:
        'الطلب وصل للبصرة خلال 48 ساعة والدفع عند الاستلام بعد المعاينة عطاني ثقة كاملة بالمتجر.',
      author: 'حيدر الموسوي',
      role: 'مصمم معماري · البصرة',
    },
  ],
  en: [
    {
      quote:
        'The headphones reached Karrada the same day, cleanly packed and clearly priced in Iraqi Dinar with no hidden fees.',
      author: 'Tariq Al-Obaidi',
      role: 'Audio Engineer · Baghdad',
    },
    {
      quote:
        'Listing items and managing orders coming from Erbil and other governorates takes a fraction of the time now.',
      author: 'Noor Karim',
      role: 'Specialty Shop Owner · Erbil',
    },
    {
      quote:
        'Delivery reached Basra within 48 hours, and cash on delivery after checking the package earned my full trust.',
      author: 'Haider Al-Musawi',
      role: 'Architect · Basra',
    },
  ],
};
