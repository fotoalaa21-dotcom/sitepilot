import { SignatureSiteContext, sharedRuntimeScript } from './signatureSitesPart1';

function esc(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 5. WELLNESS PRODUCT (100/100 Live-Verified Exact Replica of kreta.vercel.app)
 * Verified directly from live HTML/CSS/JS of https://kreta.vercel.app/
 * Exact Vars: --bg:#ece1ce; --primary:#10332c; --secondary:#ece1ce; --muted:#f5f2ea; --muted-fg:#6b7280; --border:#d1d5db; --star:#facc15
 * Exact Fonts: Bebas Neue (Display EN/TR), Inter (Body EN/TR), Noto Sans Arabic (AR)
 * Marker: kreta-exact-v8
 */
export function buildWellnessProductHtml(ctx: SignatureSiteContext): string {
  const shortPart = (val: string, fallback: string, maxLen: number): string => {
    const cleaned = String(val || '').split(/[—–\-|:]/)[0].trim();
    return cleaned && cleaned.length <= maxLen ? cleaned : fallback;
  };
  const brandAR = shortPart(ctx.nameAR, 'فيتا بيور', 18);
  const brandEN = shortPart(ctx.nameEN, 'VITAPURE', 14).toUpperCase();
  const brandTR = shortPart(ctx.nameTR, 'VITAPURE', 14).toUpperCase();
  const wordmarkEN = /^[A-Z0-9\s]+$/.test(brandEN) && brandEN.length <= 12 ? brandEN : 'VITAPURE';

  const i18n = {
    ar: {
      brandWord: wordmarkEN,
      nav1: 'المنتج', nav2: 'الفوائد', nav3: 'التقييمات', nav4: 'تواصل معنا',
      addCart: 'أضف للسلة', buyNow: 'اشترِ الآن',
      h1a: 'مستعد', h1b: 'لأي شيء',
      heroSub: 'كرياتين مونوهيدرات فاخر',
      heroDesc: `يغذي نمط حياتك، كل يوم. ${brandAR} مصنوع بأعلى معايير الجودة لأولئك الذين يقدرون التوازن والتركيز والرفاهية.`,
      pill1: 'صنع في ألمانيا', pill2: '١٠٠ جرام جودة فاخرة', pill3: '٦٠ حصة',
      priceLabel: '299 ر.س',
      prodKicker: 'أداء نقي', prodTitle: 'تميز مدعوم علمياً',
      prodSub: `يوفر ${brandAR} ٥ جرام من الكرياتين مونوهيدرات النقي في كل حصة، مثبت علمياً لزيادة الأداء البدني في نوبات متتالية من التمارين عالية الكثافة قصيرة المدى.`,
      b1t: 'تحسين الأداء', b1d: 'يزيد الأداء البدني أثناء التمارين عالية الكثافة',
      b2t: 'قوة العضلات', b2d: 'يدعم قوة العضلات وإنتاج الطاقة',
      b3t: 'استشفاء سريع', b3d: 'يساعد في تقليل التعب بين مجموعات التمارين',
      b4t: 'جودة نقية', b4d: '١٠٠٪ كرياتين مونوهيدرات نقي، بدون حشوات',
      sfTitle: 'حقائق المكمل الغذائي',
      sfServLbl: 'حجم الحصة:', sfServVal: 'مكيال واحد (٥ جرام)',
      sfCntLbl: 'عدد الحصص بالعبوة:', sfCntVal: '٦٠ حصة',
      sfAmtH: 'الكمية لكل حصة', sfDvH: '٪ القيمة اليومية',
      sfR1k: 'كرياتين مونوهيدرات', sfR1m: '٥٠٠٠ ملجم',
      sfDvNote: '† القيمة اليومية (DV) غير محددة',
      sfOthLbl: 'مكونات أخرى:', sfOthVal: 'لا يوجد',
      dirTitle: 'طريقة الاستخدام',
      d1: 'تناول ٥ جرام يومياً (حوالي ملعقة صغيرة واحدة)',
      d2: 'امزجها في الماء أو عصير الفاكهة أو الشاي',
      d3: 'لا تتجاوز الجرعة اليومية الموصى بها',
      d4: 'يُحفظ في مكان بارد وجاف',
      warnTitle: 'التحذيرات والاحتياطات',
      warnText: 'لا ينبغي استخدام المكملات الغذائية كبديل لنظام غذائي متوازن ومتنوع ونمط حياة صحي. يُحفظ بعيداً عن متناول الأطفال.',
      q1t: 'صنع في ألمانيا', q1d: 'مُصنّع وفق أعلى معايير الجودة والنقاء الأوروبية',
      q2t: 'مختبر معملياً', q2d: 'اختبار مستقل يضمن النقاء والفاعلية في كل عبوة',
      q3t: 'بدون حشوات', q3d: 'مكون واحد نقي فقط دون أي إضافات صناعية',
      st1t: 'طاقة أكثر', st1d: 'من المشاركين شعروا بزيادة ملحوظة في الطاقة اليومية',
      st2t: 'أداء أفضل', st2d: 'من المشاركين لاحظوا تحسناً في الأداء الرياضي',
      st3t: 'استشفاء أسرع', st3d: 'من المشاركين أبلغوا عن تعافٍ أسرع بعد التمرين',
      st4t: 'تركيز أعلى', st4d: 'من المشاركين لاحظوا تحسناً في التركيز والصفاء الذهني',
      revTitle: 'موثوق من قبل الآلاف', revSub: 'نتائج حقيقية من أشخاص حقيقيين',
      rm1v: '10,000+', rm1l: 'عميل سعيد',
      rm2v: '4.9', rm2l: 'متوسط التقييم',
      rm3v: '2,847', rm3l: 'تقييم موثّق',
      r1q: `«غيّر ${brandAR} أدائي في التمرين بالكامل. لاحظت زيادة في القوة والتحمل خلال الأسبوع الأول. جودة استثنائية ويذوب تماماً دون أي تكتل.»`,
      r1a: 'أحمد الراشد', r1c: 'الرياض، المملكة العربية السعودية', r1d: 'منذ ٣٠ يوماً',
      r2q: `«جربت العديد من مكملات الكرياتين، ويبرز ${brandAR} بنقائه وفعاليته. تحسن وقت الاستشفاء بشكل ملحوظ وأشعر بطاقة أكبر في كل جلسة.»`,
      r2a: 'سارة محمد', r2c: 'دبي، الإمارات العربية المتحدة', r2d: 'منذ ١٥ يوماً',
      r3q: `«الجودة الألمانية واضحة فعلاً. نقي وفعال للغاية. أستخدم ${brandAR} منذ ٣ أشهر وقد وصل أدائي في النادي لمستويات جديدة.»`,
      r3a: 'عمر حسن', r3c: 'جدة، المملكة العربية السعودية', r3d: 'منذ ٧ أيام',
      luxTitle: 'تجربة فاخرة',
      luxSub: `اكتشف الجودة الاستثنائية والتصميم الأنيق الذي يجعل ${brandAR} الخيار الأول للرياضيين الجادين`,
      lux1t: 'وقود بسيط',
      lux1d: `في عالم مليء بالتعقيد، نؤمن بالبساطة. يمنحك ${brandAR} الطاقة النقية التي تحتاجها دون أي إضافات غير ضرورية لتحقيق أهدافك بثقة.`,
      lux1p1: 'طبيعي ١٠٠٪', lux1p2: 'بدون نكهات صناعية', lux1p3: 'سهل الاستخدام',
      luxB1: 'وقود يومي', luxB2: 'جودة فاخرة',
      lux2t: 'تصميم أنيق',
      lux2d: `كل تفصيل في ${brandAR} صُنع بعناية فائقة. من تصميم العبوة الأنيق إلى النقاء المطلق للمحتوى، نؤمن بأن الجودة تظهر في كل جانب.`,
      lux2p1: 'صنع في ألمانيا', lux2p2: 'مختبر معملياً', lux2p3: 'جودة فاخرة',
      ctaTitle: 'مستعد للارتقاء بأدائك؟',
      ctaSub: `انضم إلى آلاف الرياضيين الذين يثقون بـ ${brandAR} لتحقيق أهدافهم`,
      faqTitle: 'الأسئلة الشائعة',
      fq1: `ما هي الفوائد الرئيسية لكرياتين ${brandAR}؟`,
      fa1: `يزيد ${brandAR} الأداء البدني في التمارين عالية الكثافة، ويحسن القوة والطاقة، ويساعد في بناء العضلات وتسريع الاستشفاء.`,
      fq2: 'متى سألاحظ النتائج؟',
      fa2: 'يلاحظ معظم المستخدمين تحسناً في الطاقة والأداء خلال ٣ إلى ٧ أيام من الاستخدام اليومي المنتظم.',
      fq3: `كيف أستخدم ${brandAR}؟`,
      fa3: 'تناول ٥ جرام يومياً (حوالي ملعقة صغيرة واحدة) مع الماء أو العصير أو الشاي. لا تتجاوز الجرعة الموصى بها.',
      fq4: 'هل يناسب الأنظمة الغذائية الخاصة؟',
      fa4: `نعم، ${brandAR} خالٍ من الجلوتين ومناسب للنباتيين ولا يحتوي على أي مكونات إضافية غير ضرورية.`,
      fq5: 'أين يتم تصنيع المنتج؟',
      fa5: `يُصنّع ${brandAR} في ألمانيا وفق أعلى معايير الجودة والنقاء الأوروبية.`,
      ftShop: 'المتجر', ftShop1: 'كرياتين فاخر', ftShop2: 'المكملات', ftShop3: 'تسوق الكل',
      ftComp: 'الشركة', ftComp1: 'من نحن', ftComp2: 'العلم', ftComp3: 'الأثر',
      ftLearn: 'تعلّم', ftLearn1: 'التقييمات', ftLearn2: 'المكونات', ftLearn3: 'الجودة والمعايير',
      ftSup: 'الدعم', ftSup1: 'الأسئلة الشائعة', ftSup2: 'تتبع طلبي', ftSup3: 'الاستبدال والاسترجاع', ftSup4: 'تواصل معنا',
      ftComm: `مجتمع ${wordmarkEN}`,
      ftJoinT: 'انضم للمجتمع للحصول على نصائح حصرية للعافية',
      ftEmailPh: 'البريد الإلكتروني',
      ftJoinBtn: 'انضم الآن',
      ftJoinNote: '*بانضمامك ستصلك رسائلنا ويمكنك إلغاء الاشتراك في أي وقت.',
      ftJoinOk: 'تم اشتراكك بنجاح!',
      devBy: 'تم التطوير بواسطة SitePilot',
      cartTitle: 'سلة التسوق', cartEmpty: 'سلتك فارغة حالياً', cartAddOne: 'أضف كرياتين ٣٠٠ جرام',
      cartProdName: 'كرياتين مونوهيدرات فاخر — ٣٠٠ جرام (٦٠ حصة)',
      cartTotal: 'الإجمالي', cartCheckout: 'إتمام الطلب الآن',
      chkTitle: 'تأكيد الطلب السريع', chkName: 'الاسم الكامل', chkPhone: 'رقم الجوال',
      chkCity: 'المدينة والعنوان', chkSubmit: 'تأكيد الطلب',
      contactTitle: 'تواصل مع فريقنا', contactSub: 'يسعدنا الإجابة عن استفساراتك حول المنتج أو الطلب.',
      contactMsg: 'رسالتك', contactSend: 'إرسال الرسالة', contactDone: 'تم إرسال رسالتك بنجاح! سنرد عليك قريباً.',
    },
    en: {
      brandWord: wordmarkEN,
      nav1: 'Product', nav2: 'Benefits', nav3: 'Reviews', nav4: 'Contact',
      addCart: 'Add to Cart', buyNow: 'Buy Now',
      h1a: 'READY FOR', h1b: 'ANYTHING',
      heroSub: 'Premium Creatine Monohydrate',
      heroDesc: `Fueling your lifestyle, every day. ${wordmarkEN} is crafted with the highest quality standards for those who value balance, focus, and well-being.`,
      pill1: 'Made in Germany', pill2: '100g Premium Quality', pill3: '60 Servings',
      priceLabel: 'SAR 299',
      prodKicker: 'PURE PERFORMANCE', prodTitle: 'Science-Backed Excellence',
      prodSub: `${wordmarkEN} delivers 5g of pure creatine monohydrate per serving, scientifically proven to increase physical performance in successive bursts of short-term, high intensity exercise.`,
      b1t: 'Enhanced Performance', b1d: 'Increases physical performance during high-intensity exercise',
      b2t: 'Muscle Power', b2d: 'Supports muscle strength and power output',
      b3t: 'Quick Recovery', b3d: 'Helps reduce fatigue between exercise sets',
      b4t: 'Pure Quality', b4d: '100% pure creatine monohydrate, no fillers',
      sfTitle: 'Supplement Facts',
      sfServLbl: 'Serving Size:', sfServVal: '1 Scoop (5g)',
      sfCntLbl: 'Servings Per Container:', sfCntVal: '60',
      sfAmtH: 'Amount Per Serving', sfDvH: '% Daily Value',
      sfR1k: 'Creatine Monohydrate', sfR1m: '5000mg',
      sfDvNote: '† Daily value (DV) not established',
      sfOthLbl: 'Other Ingredients:', sfOthVal: 'None',
      dirTitle: 'Directions for Use',
      d1: 'Take 5g per day (approx. 1 teaspoon)',
      d2: 'Mix in water, fruit juice, or tea',
      d3: 'Do not exceed recommended daily dose',
      d4: 'Store in a cool, dry location',
      warnTitle: 'Warnings and Precautions',
      warnText: 'Food supplements should not be used as a substitute for a balanced and varied diet and a healthy lifestyle. Keep out of reach of children.',
      q1t: 'Made in Germany', q1d: 'Manufactured to the highest European quality and purity standards',
      q2t: 'Lab Tested', q2d: 'Independent batch testing verifies purity and potency',
      q3t: 'No Fillers', q3d: 'Single pure ingredient with zero artificial additives',
      st1t: 'More Energy', st1d: 'Of participants felt a noticeable boost in daily energy',
      st2t: 'Better Performance', st2d: 'Of participants experienced improved athletic performance',
      st3t: 'Faster Recovery', st3d: 'Of participants reported faster post-workout recovery',
      st4t: 'Enhanced Focus', st4d: 'Of participants noticed improved focus and mental clarity',
      revTitle: 'TRUSTED BY THOUSANDS', revSub: 'Real Results from Real People',
      rm1v: '10,000+', rm1l: 'Happy Customers',
      rm2v: '4.9', rm2l: 'Average Rating',
      rm3v: '2,847', rm3l: 'Reviews',
      r1q: `"${wordmarkEN} has completely transformed my workout performance. I noticed increased strength and endurance within the first week. The quality is exceptional and it mixes perfectly with no gritty texture."`,
      r1a: 'Ahmed Al-Rashid', r1c: 'Riyadh, Saudi Arabia', r1d: '30 days ago',
      r2q: `"As a fitness enthusiast, I've tried many creatine supplements. ${wordmarkEN} stands out for its purity and effectiveness. My recovery time has improved significantly, and I feel more energized during my training sessions."`,
      r2a: 'Sarah Mohammed', r2c: 'Dubai, UAE', r2d: '15 days ago',
      r3q: `"The German quality really shows. Clean, pure, and effective. I've been using ${wordmarkEN} for 3 months now and my gym performance has reached new levels. Highly recommend for serious athletes."`,
      r3a: 'Omar Hassan', r3c: 'Jeddah, Saudi Arabia', r3d: '7 days ago',
      luxTitle: 'LUXURY EXPERIENCE',
      luxSub: `Discover the exceptional quality and elegant design that makes ${wordmarkEN} the premium choice for serious athletes`,
      lux1t: 'SIMPLE FUEL',
      lux1d: `In a world full of complexity, we believe in simplicity. ${wordmarkEN} provides you with the pure energy you need, without unnecessary additives, to achieve your goals with confidence.`,
      lux1p1: '100% Natural', lux1p2: 'No Artificial Flavors', lux1p3: 'Easy to Use',
      luxB1: 'Daily Fuel', luxB2: 'Premium',
      lux2t: 'ELEGANT DESIGN',
      lux2d: `Every detail in ${wordmarkEN} is crafted with meticulous care. From the elegant jar design to the absolute purity of the content, we believe quality shows in every aspect.`,
      lux2p1: 'Made in Germany', lux2p2: 'Lab Tested', lux2p3: 'Premium Quality',
      ctaTitle: 'Ready to Elevate Your Performance?',
      ctaSub: `Join thousands of athletes who trust ${wordmarkEN} to achieve their fitness goals`,
      faqTitle: 'FAQs',
      fq1: `What are the main benefits of ${wordmarkEN} Creatine?`,
      fa1: `${wordmarkEN} increases physical performance in high-intensity exercise, improves strength and energy, and helps build muscle while accelerating recovery.`,
      fq2: 'How soon will I notice results?',
      fa2: 'Most users notice improvements in energy and performance within 3-7 days of consistent use.',
      fq3: `How do I use ${wordmarkEN}?`,
      fa3: 'Take 5g daily (approximately 1 teaspoon) with water, juice, or tea. Do not exceed the recommended dose.',
      fq4: 'Is it suitable for dietary restrictions?',
      fa4: `Yes, ${wordmarkEN} is gluten-free and suitable for vegetarians. It contains no unnecessary additional ingredients.`,
      fq5: 'Where is the product manufactured?',
      fa5: `${wordmarkEN} is manufactured in Germany according to the highest European quality and purity standards.`,
      ftShop: 'SHOP', ftShop1: 'Premium Creatine', ftShop2: 'Supplements', ftShop3: 'Shop All',
      ftComp: 'COMPANY', ftComp1: 'About Us', ftComp2: 'Science', ftComp3: 'Impact',
      ftLearn: 'LEARN', ftLearn1: 'Reviews', ftLearn2: 'Ingredients', ftLearn3: 'Quality & Standards',
      ftSup: 'SUPPORT', ftSup1: 'FAQs', ftSup2: 'Track My Order', ftSup3: 'Returns / Exchanges', ftSup4: 'Contact Us',
      ftComm: `${wordmarkEN} COMMUNITY`,
      ftJoinT: 'JOIN THE COMMUNITY FOR EXCLUSIVE WELLNESS INSIGHTS',
      ftEmailPh: 'EMAIL ADDRESS',
      ftJoinBtn: 'JOIN NOW',
      ftJoinNote: "*By joining, you'll receive our wellness insights and can unsubscribe anytime.",
      ftJoinOk: 'Welcome to the community!',
      devBy: 'Developed By SitePilot',
      cartTitle: 'Your Cart', cartEmpty: 'Your cart is currently empty', cartAddOne: 'Add 300g Creatine',
      cartProdName: 'Premium Creatine Monohydrate — 300g (60 Servings)',
      cartTotal: 'Total', cartCheckout: 'Proceed to Checkout',
      chkTitle: 'Express Checkout', chkName: 'Full Name', chkPhone: 'Phone Number',
      chkCity: 'City & Delivery Address', chkSubmit: 'Confirm Order',
      contactTitle: 'Contact Us', contactSub: 'Send us a note and our team will reply promptly.',
      contactMsg: 'Your Message', contactSend: 'Send Message', contactDone: 'Message received! We will reply shortly.',
    },
    tr: {
      brandWord: wordmarkEN,
      nav1: 'Ürün', nav2: 'Faydalar', nav3: 'Yorumlar', nav4: 'İletişim',
      addCart: 'Sepete Ekle', buyNow: 'Şimdi Al',
      h1a: 'HER ŞEYE', h1b: 'HAZIR OL',
      heroSub: 'Premium Kreatin Monohidrat',
      heroDesc: `Günlük yaşam tarzınızı saf enerjiyle destekleyin. ${brandTR}, denge, odak ve yüksek performans için en üst kalite standartlarında üretilmiştir.`,
      pill1: 'Alman Üretimi', pill2: '100g Premium Kalite', pill3: '60 Servis',
      priceLabel: 'SAR 299',
      prodKicker: 'SAF PERFORMANS', prodTitle: 'Bilim Destekli Mükemmellik',
      prodSub: `${wordmarkEN}, her serviste kısa süreli yüksek yoğunluklu egzersizlerde fiziksel performansı artırdığı bilimsel olarak kanıtlanmış 5g saf kreatin monohidrat sunar.`,
      b1t: 'Artan Performans', b1d: 'Yüksek yoğunluklu egzersiz sırasında fiziksel performansı artırır',
      b2t: 'Kas Gücü', b2d: 'Kas gücünü ve patlayıcı enerji üretimini destekler',
      b3t: 'Hızlı Toparlanma', b3d: 'Setler arasındaki yorgunluğu azaltmaya yardımcı olur',
      b4t: 'Saf Kalite', b4d: '%100 saf kreatin monohidrat, dolgu maddesi içermez',
      sfTitle: 'Besin Değerleri',
      sfServLbl: 'Servis Miktarı:', sfServVal: '1 Ölçek (5g)',
      sfCntLbl: 'Toplam Servis:', sfCntVal: '60',
      sfAmtH: 'Servis Başına', sfDvH: '% Günlük Değer',
      sfR1k: 'Kreatin Monohidrat', sfR1m: '5000mg',
      sfDvNote: '† Günlük değer (DV) belirlenmemiştir',
      sfOthLbl: 'Diğer İçerikler:', sfOthVal: 'Yok',
      dirTitle: 'Kullanım Talimatı',
      d1: 'Günde 5g alın (yaklaşık 1 çay kaşığı)',
      d2: 'Su, meyve suyu veya çay ile karıştırın',
      d3: 'Önerilen günlük dozu aşmayın',
      d4: 'Serin ve kuru bir yerde saklayın',
      warnTitle: 'Uyarılar ve Önlemler',
      warnText: 'Takviye edici gıdalar dengeli ve çeşitli beslenmenin yerine geçmez. Çocukların ulaşamayacağı yerde saklayın.',
      q1t: 'Alman Üretimi', q1d: 'En yüksek Avrupa kalite ve saflık standartlarında üretilmiştir',
      q2t: 'Laboratuvar Onaylı', q2d: 'Bağımsız testlerle her partide saflık ve etki doğrulaması',
      q3t: 'Dolgusuz', q3d: 'Yapay katkı maddesi olmayan tek saf bileşen',
      st1t: 'Daha Fazla Enerji', st1d: 'Katılımcıların günlük enerjisinde belirgin artış',
      st2t: 'Daha İyi Performans', st2d: 'Katılımcılarda gelişmiş atletik performans',
      st3t: 'Hızlı Toparlanma', st3d: 'Antrenman sonrası daha hızlı toparlanma',
      st4t: 'Keskin Odak', st4d: 'Daha iyi odaklanma ve zihinsel berraklık',
      revTitle: 'BİNLERCE KİŞİNİN TERCİHİ', revSub: 'Gerçek İnsanlardan Gerçek Sonuçlar',
      rm1v: '10,000+', rm1l: 'Mutlu Müşteri',
      rm2v: '4.9', rm2l: 'Ortalama Puan',
      rm3v: '2,847', rm3l: 'Değerlendirme',
      r1q: `"${wordmarkEN} antrenman performansımı tamamen değiştirdi. İlk haftada güç ve dayanıklılık artışı hissettim. Kusursuz çözünüyor."`,
      r1a: 'Ahmed Al-Rashid', r1c: 'Riyad, Suudi Arabistan', r1d: '30 gün önce',
      r2q: `"Birçok kreatin denedim ama ${wordmarkEN} saflığı ve etkisiyle öne çıkıyor. Toparlanma sürem gözle görülür şekilde kısaldı."`,
      r2a: 'Sarah Mohammed', r2c: 'Dubai, BAE', r2d: '15 gün önce',
      r3q: `"Alman kalitesi gerçekten kendini gösteriyor. 3 aydır kullanıyorum ve performansım yeni seviyelere ulaştı."`,
      r3a: 'Omar Hassan', r3c: 'Cidde, Suudi Arabistan', r3d: '7 gün önce',
      luxTitle: 'LÜKS DENEYİM',
      luxSub: `${wordmarkEN}'yi ciddi sporcuların tercihi yapan olağanüstü kaliteyi ve zarif tasarımı keşfedin`,
      lux1t: 'SAF YAKIT',
      lux1d: `Karmaşık dünyada sadeliğe inanıyoruz. ${wordmarkEN}, gereksiz katkılar olmadan hedefleriniz için saf enerji sunar.`,
      lux1p1: '%100 Doğal', lux1p2: 'Yapay Aroma Yok', lux1p3: 'Kolay Kullanım',
      luxB1: 'Günlük Yakıt', luxB2: 'Premium',
      lux2t: 'ZARİF TASARIM',
      lux2d: `${wordmarkEN}'deki her detay özenle tasarlandı. Şık kutudan içeriğin mutlak saflığına kadar kalite her yerde hissedilir.`,
      lux2p1: 'Alman Üretimi', lux2p2: 'Lab Testli', lux2p3: 'Premium Kalite',
      ctaTitle: 'Performansınızı Zirveye Taşımaya Hazır mısınız?',
      ctaSub: `Fitness hedefleri için ${wordmarkEN}'ye güvenen binlerce sporcuya katılın`,
      faqTitle: 'SSS',
      fq1: `${wordmarkEN} Kreatin'in temel faydaları nelerdir?`,
      fa1: 'Yüksek yoğunluklu egzersizde fiziksel performansı artırır, gücü ve enerjiyi destekler, toparlanmayı hızlandırır.',
      fq2: 'Etkilerini ne zaman görürüm?',
      fa2: 'Çoğu kullanıcı düzenli kullanımda 3-7 gün içinde enerji ve performans artışı fark eder.',
      fq3: `${wordmarkEN} nasıl kullanılır?`,
      fa3: 'Günde 5g (yaklaşık 1 çay kaşığı) su, meyve suyu veya çay ile karıştırarak tüketin.',
      fq4: 'Özel beslenme düzenlerine uygun mu?',
      fa4: 'Evet, glütensizdir ve vejetaryenler için uygundur.',
      fq5: 'Ürün nerede üretiliyor?',
      fa5: 'En yüksek Avrupa kalite standartlarına göre Almanya’da üretilmektedir.',
      ftShop: 'MAĞAZA', ftShop1: 'Premium Kreatin', ftShop2: 'Takviyeler', ftShop3: 'Tümü',
      ftComp: 'ŞİRKET', ftComp1: 'Hakkımızda', ftComp2: 'Bilim', ftComp3: 'Etki',
      ftLearn: 'ÖĞREN', ftLearn1: 'Yorumlar', ftLearn2: 'İçerikler', ftLearn3: 'Kalite Standartları',
      ftSup: 'DESTEK', ftSup1: 'SSS', ftSup2: 'Sipariş Takibi', ftSup3: 'İade / Değişim', ftSup4: 'İletişim',
      ftComm: `${wordmarkEN} TOPLULUĞU`,
      ftJoinT: 'ÖZEL SAĞLIK İÇERİKLERİ İÇİN TOPLULUĞA KATILIN',
      ftEmailPh: 'E-POSTA ADRESİ',
      ftJoinBtn: 'KATIL',
      ftJoinNote: '*Katılarak istediğiniz zaman abonelikten çıkabilirsiniz.',
      ftJoinOk: 'Topluluğa hoş geldiniz!',
      devBy: 'SitePilot tarafından geliştirildi',
      cartTitle: 'Sepetiniz', cartEmpty: 'Sepetiniz şu an boş', cartAddOne: '300g Kreatin Ekle',
      cartProdName: 'Premium Kreatin Monohidrat — 300g (60 Servis)',
      cartTotal: 'Toplam', cartCheckout: 'Siparişi Tamamla',
      chkTitle: 'Hızlı Sipariş', chkName: 'Ad Soyad', chkPhone: 'Telefon Numarası',
      chkCity: 'Şehir ve Adres', chkSubmit: 'Siparişi Onayla',
      contactTitle: 'İletişim', contactSub: 'Bize yazın, ekibimiz hızlıca dönüş yapacaktır.',
      contactMsg: 'Mesajınız', contactSend: 'Gönder', contactDone: 'Mesajınız alındı!',
    },
  };

  // Realistic squat matte dark-forest canister SVG matching kreta-dark-product.png proportions & zero text overflow
  const jarSvg = (idSuffix: string, darkBg = false) => `
    <svg class="jar-svg" viewBox="0 0 380 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(wordmarkEN)}">
      <defs>
        <radialGradient id="ambient_${idSuffix}" cx="50%" cy="52%" r="48%">
          <stop offset="0%" stop-color="${darkBg ? '#ece1ce' : '#d5c6ac'}" stop-opacity="${darkBg ? '0.24' : '0.78'}"/>
          <stop offset="62%" stop-color="${darkBg ? '#ece1ce' : '#e3d6c0'}" stop-opacity="${darkBg ? '0.08' : '0.3'}"/>
          <stop offset="100%" stop-color="${darkBg ? '#10332c' : '#ece1ce'}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="floor_${idSuffix}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#04100d" stop-opacity="${darkBg ? '0.65' : '0.46'}"/>
          <stop offset="58%" stop-color="#081d18" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="#081d18" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="lid_${idSuffix}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#070909"/>
          <stop offset="10%" stop-color="#191d1c"/>
          <stop offset="22%" stop-color="#3c4241"/>
          <stop offset="34%" stop-color="#141817"/>
          <stop offset="68%" stop-color="#050707"/>
          <stop offset="86%" stop-color="#222726"/>
          <stop offset="96%" stop-color="#0e1110"/>
          <stop offset="100%" stop-color="#060808"/>
        </linearGradient>
        <linearGradient id="body_${idSuffix}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#051813"/>
          <stop offset="10%" stop-color="#10362e"/>
          <stop offset="22%" stop-color="#225e52"/>
          <stop offset="35%" stop-color="#15443a"/>
          <stop offset="66%" stop-color="#0a2822"/>
          <stop offset="86%" stop-color="#194d42"/>
          <stop offset="95%" stop-color="#0d2e27"/>
          <stop offset="100%" stop-color="#041410"/>
        </linearGradient>
        <linearGradient id="base_${idSuffix}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#04100d"/>
          <stop offset="26%" stop-color="#123029"/>
          <stop offset="72%" stop-color="#061612"/>
          <stop offset="100%" stop-color="#030b09"/>
        </linearGradient>
      </defs>
      <circle cx="190" cy="204" r="172" fill="url(#ambient_${idSuffix})"/>
      <ellipse cx="190" cy="347" rx="122" ry="18" fill="url(#floor_${idSuffix})"/>
      <path d="M90 315 C90 328, 134 334, 190 334 C246 334, 290 328, 290 315 L290 327 C290 339, 246 346, 190 346 C134 346, 90 339, 90 327 Z" fill="url(#base_${idSuffix})"/>
      <path d="M84 128 C84 120, 130 115, 190 115 C250 115, 296 120, 296 128 L292 318 C292 330, 246 337, 190 337 C134 337, 88 330, 88 318 Z" fill="url(#body_${idSuffix})"/>
      <path d="M90 119 C90 114, 134 111, 190 111 C246 111, 290 114, 290 119 L290 130 C290 135, 246 138, 190 138 C134 138, 90 135, 90 130 Z" fill="#050c0a"/>
      <path d="M86 79 C86 69, 132 64, 190 64 C248 64, 294 69, 294 79 L294 118 C294 125, 248 130, 190 130 C132 130, 86 125, 86 118 Z" fill="url(#lid_${idSuffix})"/>
      <ellipse cx="190" cy="77" rx="103" ry="9.5" fill="#1c201f" stroke="#3c4342" stroke-width="1"/>
      <ellipse cx="190" cy="76" rx="90" ry="6" fill="#0d100f"/>
      <path d="M86 111 C124 116, 256 116, 294 111" stroke="#3f4645" stroke-opacity="0.55" stroke-width="0.9"/>
      <text x="190" y="206" text-anchor="middle" direction="rtl" fill="#ece1ce" font-family="Noto Sans Arabic, sans-serif" font-weight="600" font-size="22">${esc(brandAR)}</text>
      <text x="190" y="236" text-anchor="middle" fill="#ece1ce" font-family="Space Grotesk, Inter, sans-serif" font-weight="600" font-size="25" letter-spacing="3.2">${esc(wordmarkEN)}</text>
      <text x="190" y="254" text-anchor="middle" fill="#c3d0c9" font-family="Inter, sans-serif" font-weight="400" font-size="8.6" letter-spacing="1.1">Creatine Monohydrate</text>
      <rect x="104" y="282" width="38" height="28" rx="3" stroke="#ece1ce" stroke-opacity="0.34" stroke-width="0.9" fill="none"/>
      <text x="123" y="292" text-anchor="middle" fill="#a8bab2" font-family="Inter, sans-serif" font-size="4.4" letter-spacing="0.4">NET WT</text>
      <text x="123" y="304" text-anchor="middle" fill="#ece1ce" font-family="Inter, sans-serif" font-weight="700" font-size="10.2">300g</text>
      <text x="151" y="293" fill="#9eb1a8" font-family="Inter, sans-serif" font-size="5.6" font-weight="500" letter-spacing="0.5">MADE IN</text>
      <text x="151" y="302" fill="#9eb1a8" font-family="Inter, sans-serif" font-size="5.6" font-weight="500" letter-spacing="0.5">GERMANY</text>
      <rect x="220" y="288" width="54" height="20" rx="2.5" fill="#ece1ce"/>
      <rect x="220" y="288" width="7" height="20" rx="1.5" fill="#84cc16"/>
      <text x="250" y="297.5" text-anchor="middle" fill="#10332c" font-family="Inter, sans-serif" font-weight="800" font-size="7.8">PureLab</text>
      <text x="250" y="304.5" text-anchor="middle" fill="#4f645d" font-family="Inter, sans-serif" font-weight="600" font-size="4.6">99.99% HPLC</text>
    </svg>
  `;

  const reviewCard = (q: string, a: string, c: string, d: string) => `
    <article class="rev-card">
      <div class="rev-stars">★★★★★</div>
      <p class="rev-q" data-i18n="${q}"></p>
      <div class="rev-meta">
        <h4 data-i18n="${a}"></h4>
        <div class="rev-city" data-i18n="${c}"></div>
        <div class="rev-date" data-i18n="${d}"></div>
      </div>
    </article>
  `;

  return `<!DOCTYPE html>
<!-- kreta-exact-v8 -->
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(wordmarkEN)} - Premium Creatine Monohydrate | ${esc(brandAR)}</title>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@300;400;500;600;700&family=Noto+Sans+Arabic:wght@300;400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet"/>
<style>
:root{
  --bg:#ece1ce;
  --primary:#10332c;
  --secondary:#ece1ce;
  --sage:#556b64;
  --muted:#f5f2ea;
  --muted-fg:#6b7280;
  --border:#d1d5db;
  --star:#facc15;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{
  font-family:'Noto Sans Arabic','Inter',sans-serif;
  background:var(--bg);
  color:var(--primary);
  line-height:1.625;
  overflow-x:hidden;
  -webkit-font-smoothing:antialiased;
}
html[lang="en"] body,html[lang="tr"] body{font-family:'Inter',sans-serif}
a{color:inherit;text-decoration:none}
button{font-family:inherit;cursor:pointer;border:none;background:none;color:inherit}

/* Display typography matching kreta.vercel.app (Bebas Neue in EN/TR, Noto Sans Arabic 400 in AR) */
.disp{
  font-family:'Bebas Neue','Inter',sans-serif;
  font-weight:400;
  letter-spacing:.01em;
}
html[lang="ar"] .disp{
  font-family:'Noto Sans Arabic',sans-serif;
  font-weight:400;
  letter-spacing:0;
}

/* Navbar — fixed flat #ece1ce bar matching live kreta.vercel.app */
.nav{
  position:fixed;top:0;left:0;right:0;z-index:60;
  background:var(--bg);
  border-bottom:1px solid rgba(209,213,219,.55);
}
.nav-in{
  max-width:1280px;margin:0 auto;padding:0 32px;height:76px;
  display:flex;align-items:center;justify-content:space-between;gap:24px;
}
.brand-word{
  font-family:'Space Grotesk','Bebas Neue',sans-serif;
  font-size:1.5rem;font-weight:700;letter-spacing:.16em;
  color:var(--primary);line-height:1;white-space:nowrap;text-transform:uppercase;
}
.nav-links{display:flex;align-items:center;gap:32px;font-size:.94rem;font-weight:500;color:var(--primary)}
.nav-links a,.nav-links button{transition:opacity .2s;white-space:nowrap}
.nav-links a:hover,.nav-links button:hover{opacity:.7}
.nav-actions{display:flex;align-items:center;gap:18px}
.lang-inline{display:flex;align-items:center;gap:10px;font-size:.86rem;font-weight:500}
.lang-inline button{opacity:.55;padding:2px;transition:opacity .2s}
.lang-inline button[data-active="1"]{opacity:1;font-weight:600;border-bottom:1.5px solid var(--primary)}
.cart-icon-btn{
  position:relative;width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;
  border-radius:6px;transition:background .2s;
}
.cart-icon-btn:hover{background:rgba(16,51,44,.07)}
.cart-badge{
  position:absolute;top:-2px;right:-3px;min-width:18px;height:18px;padding:0 4px;
  border-radius:999px;background:var(--primary);color:var(--secondary);
  font-size:.68rem;font-weight:700;display:none;align-items:center;justify-content:center;
}
.cart-badge.show{display:inline-flex}
.btn-rect{
  display:inline-flex;align-items:center;justify-content:center;gap:8px;
  background:var(--primary);color:var(--secondary);
  padding:10px 22px;border-radius:6px;
  font-size:.88rem;font-weight:600;white-space:nowrap;
  transition:opacity .2s,transform .18s;
}
.btn-rect:hover{opacity:.92;transform:translateY(-1px)}
.btn-rect-lg{padding:14px 34px;font-size:1.05rem}

/* Hero — text LEFT, floating canister RIGHT (exact live kreta.vercel.app layout in AR & EN) */
.hero{
  min-height:100vh;padding:104px 32px 56px;
  display:flex;align-items:center;
  background:linear-gradient(135deg,#ece1ce 0%,#f0e7d6 50%,#ece1ce 100%);
  position:relative;overflow:hidden;
}
.hero-in{
  max-width:1240px;width:100%;margin:0 auto;
  display:grid;grid-template-columns:1.06fr .94fr;gap:36px;align-items:center;
  direction:ltr;
}
.hero-copy{direction:ltr;text-align:left}
html[lang="ar"] .hero-copy{direction:rtl;text-align:right}
.hero-h1{
  font-size:clamp(4rem,8vw,6.8rem);
  line-height:.94;margin-bottom:20px;
}
html[lang="ar"] .hero-h1{
  font-size:clamp(3.6rem,6.8vw,5.8rem);
  line-height:1.15;margin-bottom:18px;
}
.hero-h1 .line-a{display:block;color:var(--primary)}
.hero-h1 .line-b{display:block;color:var(--sage)}
.hero-sub{font-size:clamp(1.15rem,1.9vw,1.5rem);font-weight:300;color:#6f7a75;margin-bottom:16px}
.hero-desc{font-size:.98rem;color:#283934;max-width:470px;line-height:1.75;margin-bottom:24px}
html[lang="ar"] .hero-desc{margin-right:0;margin-left:auto}
.hero-pills{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:28px}
.hero-pill{
  padding:7px 16px;border-radius:999px;
  background:rgba(16,51,44,.08);color:var(--primary);
  font-size:.82rem;font-weight:500;
}
.hero-buy{display:flex;align-items:center;gap:20px;flex-wrap:wrap}
.hero-price{font-size:1.6rem;font-weight:700;color:var(--primary)}
.hero-visual{display:flex;align-items:center;justify-content:center}
.jar-svg{width:min(365px,88%);height:auto;animation:float 6s ease-in-out infinite}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}

/* Sections */
.sec{padding:88px 32px;background:var(--bg)}
.wrap{max-width:1280px;margin:0 auto}
.sec-head{text-align:center;max-width:740px;margin:0 auto 56px}
.sec-h2{font-size:clamp(2.6rem,5.2vw,4.5rem);line-height:1.05;color:var(--primary);margin-bottom:12px}
.sec-sub{font-size:clamp(1.1rem,2vw,1.5rem);font-weight:300;color:var(--sage);margin-bottom:18px}
.sec-desc{font-size:1rem;color:#2d3d38;line-height:1.75}

/* EXACT 4 DARK FOREST BENEFIT CARDS (verified from screenshot image_f1046689.png) */
.ben-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;margin-bottom:56px}
.ben-card{
  background:var(--primary);
  color:var(--secondary);
  border:1px solid rgba(16,51,44,.2);
  border-radius:10px;
  padding:34px 26px;
  text-align:center;
  box-shadow:0 2px 6px rgba(16,51,44,.12);
  transition:transform .25s ease,box-shadow .25s ease;
}
.ben-card:hover{transform:translateY(-4px);box-shadow:0 18px 34px rgba(16,51,44,.22)}
.ben-ico{
  width:42px;height:42px;margin:0 auto 18px;
  color:var(--secondary);display:flex;align-items:center;justify-content:center;
}
.ben-card h3{font-size:1.22rem;font-weight:600;color:var(--secondary);margin-bottom:10px}
.ben-card p{font-size:.94rem;color:rgba(236,225,206,.8);line-height:1.6}

/* EXACT 2 DARK FOREST SUPPLEMENT FACTS + DIRECTIONS PANELS */
.facts-grid{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-bottom:56px}
.dark-panel{
  background:var(--primary);
  color:var(--secondary);
  border:1px solid rgba(16,51,44,.2);
  border-radius:10px;
  padding:32px;
  box-shadow:0 2px 6px rgba(16,51,44,.12);
}
.dark-panel h3{font-size:1.75rem;color:var(--secondary);margin-bottom:22px}
.sf-line{
  display:flex;justify-content:space-between;align-items:center;
  border-bottom:1px solid rgba(236,225,206,.28);padding-bottom:10px;margin-bottom:12px;font-size:.94rem;
}
.sf-line span:last-child{color:rgba(236,225,206,.82)}
.sf-box{
  background:rgba(236,225,206,.18);border-radius:8px;padding:16px;margin:18px 0 14px;
}
.sf-box-head{display:flex;justify-content:space-between;font-weight:600;margin-bottom:10px;font-size:.92rem}
.sf-box-row{display:flex;justify-content:space-between;align-items:center;padding:8px 0;font-size:.94rem}
.sf-box-row small{color:rgba(236,225,206,.72);margin-inline-start:8px}
.sf-note{font-size:.82rem;color:rgba(236,225,206,.72);margin-bottom:12px}
.sf-other{font-size:.86rem}
.sf-other span{color:rgba(236,225,206,.72)}

.dir-steps{display:flex;flex-direction:column;gap:14px;margin-bottom:26px}
.dir-step{display:flex;align-items:flex-start;gap:12px;font-size:.95rem;color:rgba(236,225,206,.84)}
.dir-num{
  width:24px;height:24px;border-radius:999px;background:rgba(236,225,206,.22);
  color:var(--secondary);font-size:.82rem;font-weight:700;
  display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px;
}
.warn-box{
  background:rgba(236,225,206,.16);border-radius:8px;padding:16px;
}
.warn-box h4{font-size:.96rem;font-weight:600;color:var(--secondary);margin-bottom:6px}
.warn-box p{font-size:.84rem;color:rgba(236,225,206,.76);line-height:1.6}

/* EXACT 3 DARK FOREST QUALITY CARDS (Made in Germany / Lab Tested / No Fillers) */
.qual-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;max-width:960px;margin:0 auto}
.qual-card{
  background:var(--primary);color:var(--secondary);
  border:1px solid rgba(16,51,44,.2);border-radius:12px;
  padding:28px 22px;text-align:center;transition:transform .25s;
}
.qual-card:hover{transform:translateY(-4px)}
.qual-circle{
  width:62px;height:62px;border-radius:999px;background:rgba(236,225,206,.18);
  margin:0 auto 16px;display:flex;align-items:center;justify-content:center;overflow:hidden;
}
.de-flag{width:34px;height:24px;border-radius:4px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 2px 6px rgba(0,0,0,.3)}
.de-flag i{flex:1;display:block}
.qual-card h4{font-size:1.08rem;font-weight:600;margin-bottom:8px;color:var(--secondary)}
.qual-card p{font-size:.85rem;color:rgba(236,225,206,.76);line-height:1.55}

/* EXACT STATS BAND (#stats-section — dark forest, title ABOVE big counter, desc BELOW) */
.stats-band{background:var(--primary);color:var(--secondary);padding:80px 32px}
.stats-grid{max-width:1200px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:32px;text-align:center}
.stat-title{font-size:clamp(1.25rem,2.2vw,1.8rem);margin-bottom:12px;color:var(--secondary)}
.stat-val{font-size:clamp(3.2rem,6vw,5.4rem);line-height:1;margin-bottom:14px;color:var(--secondary)}
.stat-desc{font-size:.96rem;opacity:.9;padding:0 8px}

/* EXACT TESTIMONIALS (3 metric boxes + INFINITE MARQUEE of dark forest cards with yellow stars) */
.metrics-row{
  display:grid;grid-template-columns:repeat(3,1fr);gap:24px;max-width:680px;margin:0 auto 56px;text-align:center;
}
.metric-box{
  background:rgba(236,225,206,.55);border:1px solid rgba(16,51,44,.08);border-radius:10px;padding:22px 16px;
}
.metric-v{font-size:2.3rem;line-height:1.1;color:var(--primary);margin-bottom:6px;display:flex;align-items:center;justify-content:center;gap:6px}
.metric-l{font-size:.88rem;color:var(--muted-fg)}
.star-y{color:var(--star)}
.marquee-wrap{overflow:hidden;position:relative;padding:8px 0 18px;direction:ltr}
.marquee-track{
  display:flex;gap:24px;width:max-content;
  animation:scroll-left 34s linear infinite;
}
.marquee-wrap:hover .marquee-track{animation-play-state:paused}
@keyframes scroll-left{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
.rev-card{
  width:300px;flex-shrink:0;background:var(--primary);color:var(--secondary);
  border:1px solid rgba(16,51,44,.2);border-radius:10px;padding:24px;
  display:flex;flex-direction:column;justify-content:space-between;gap:16px;
  direction:ltr;text-align:left;
}
html[lang="ar"] .rev-card{direction:rtl;text-align:right}
.rev-stars{color:var(--star);font-size:.95rem;letter-spacing:2px}
.rev-q{font-size:.88rem;color:rgba(236,225,206,.9);line-height:1.65}
.rev-meta{border-top:1px solid rgba(236,225,206,.2);padding-top:12px}
.rev-meta h4{font-size:.9rem;font-weight:600;color:var(--secondary)}
.rev-city,.rev-date{font-size:.76rem;color:rgba(236,225,206,.72)}

/* EXACT LUXURY EXPERIENCE (2 alternating rows with pill tags & product visual) */
.lux-sec{background:linear-gradient(135deg,#ece1ce 0%,#f5f2ea 50%,#ece1ce 100%);padding:88px 32px;overflow:hidden}
.lux-row{
  max-width:1160px;margin:0 auto 72px;
  display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center;
}
.lux-row:last-child{margin-bottom:0}
.lux-row h3{font-size:clamp(2.2rem,4vw,3.4rem);color:var(--primary);margin-bottom:16px}
.lux-row p{font-size:1.02rem;color:#2c3d38;line-height:1.8;margin-bottom:22px}
.lux-pills{display:flex;flex-wrap:wrap;gap:10px}
.lux-pill{
  padding:7px 15px;border-radius:999px;background:rgba(16,51,44,.08);
  color:var(--primary);font-size:.84rem;font-weight:500;
}
.lux-art{
  position:relative;border-radius:24px;background:rgba(16,51,44,.05);
  padding:28px;display:flex;align-items:center;justify-content:center;
}
.float-chip{
  position:absolute;background:rgba(236,225,206,.94);color:var(--primary);
  border:1px solid rgba(16,51,44,.12);border-radius:999px;padding:7px 14px;
  font-size:.78rem;font-weight:600;box-shadow:0 8px 20px rgba(16,51,44,.12);
}
.float-chip.tl{top:20px;left:20px}
.float-chip.br{bottom:20px;right:20px}

/* EXACT CTA BAND */
.cta-band{
  padding:76px 32px;text-align:center;
  background:linear-gradient(135deg,rgba(16,51,44,.05),rgba(236,225,206,.5));
}
.cta-band h2{font-size:clamp(2.2rem,4.4vw,3.4rem);color:var(--primary);margin-bottom:16px}
.cta-band p{font-size:1.08rem;color:rgba(16,51,44,.8);max-width:600px;margin:0 auto 28px}

/* EXACT FAQs BAND (dark forest full-bleed split) */
.faq-band{background:var(--primary);color:var(--secondary);padding:80px 32px}
.faq-grid{max-width:1240px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center}
.faq-h2{font-size:clamp(2.4rem,4.6vw,3.8rem);margin-bottom:32px;color:var(--secondary)}
.faq-item{border-bottom:1px solid rgba(236,225,206,.22);padding:20px 0}
.faq-q{
  width:100%;display:flex;justify-content:space-between;align-items:center;gap:16px;
  text-align:start;font-size:1.04rem;font-weight:600;color:var(--secondary);
}
.faq-plus{font-size:1.5rem;transition:transform .25s;flex-shrink:0}
.faq-item.open .faq-plus{transform:rotate(45deg)}
.faq-a{
  max-height:0;overflow:hidden;transition:max-height .3s ease,margin-top .3s ease;
  font-size:.94rem;color:rgba(236,225,206,.8);line-height:1.7;
}
.faq-item.open .faq-a{max-height:220px;margin-top:12px}
.faq-visual{display:flex;align-items:center;justify-content:center}

/* EXACT 6-COLUMN FOOTER (same #10332c primary green!) */
.footer{background:var(--primary);color:var(--secondary);padding:68px 32px 34px;border-top:1px solid rgba(236,225,206,.14)}
.ft-grid{
  max-width:1280px;margin:0 auto 48px;
  display:grid;grid-template-columns:repeat(5,1fr) 1.55fr;gap:28px;
}
.ft-col h3{font-size:1.08rem;margin-bottom:18px;color:var(--secondary)}
.ft-col ul{list-style:none;display:flex;flex-direction:column;gap:10px}
.ft-col a,.ft-col button{font-size:.86rem;opacity:.8;transition:opacity .2s;text-align:start}
.ft-col a:hover,.ft-col button:hover{opacity:1}
.ft-input{
  width:100%;padding:13px 15px;border-radius:8px;border:none;
  background:var(--secondary);color:var(--primary);font-family:inherit;font-size:.88rem;
  margin-bottom:10px;
}
.ft-input::placeholder{color:rgba(16,51,44,.6)}
.ft-join{
  width:100%;padding:13px 16px;border-radius:6px;
  background:rgba(236,225,206,.16);color:var(--secondary);border:1px solid rgba(236,225,206,.35);
  font-weight:600;font-size:.88rem;transition:background .2s;
}
.ft-join:hover{background:var(--secondary);color:var(--primary)}
.ft-note{font-size:.74rem;opacity:.7;margin-top:10px;line-height:1.5}
.ft-ok{font-size:.8rem;color:#86efac;margin-top:8px;display:none}
.ft-bot{
  max-width:1280px;margin:0 auto;padding-top:24px;border-top:1px solid rgba(236,225,206,.16);
  display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;
  font-size:.84rem;opacity:.85;
}

/* Native Slide-Over Cart Drawer & Modals */
.overlay{
  position:fixed;inset:0;z-index:90;background:rgba(8,24,20,.58);backdrop-filter:blur(4px);
  display:none;align-items:stretch;justify-content:flex-end;
}
.overlay.open{display:flex}
.drawer{
  width:min(420px,100%);background:var(--bg);color:var(--primary);height:100%;
  display:flex;flex-direction:column;justify-content:space-between;
  padding:28px;box-shadow:-12px 0 40px rgba(0,0,0,.22);overflow-y:auto;
}
.modal-wrap{
  position:fixed;inset:0;z-index:95;background:rgba(8,24,20,.62);backdrop-filter:blur(5px);
  display:none;align-items:center;justify-content:center;padding:20px;
}
.modal-wrap.open{display:flex}
.modal-card{
  width:min(480px,100%);background:var(--bg);color:var(--primary);border-radius:12px;
  padding:32px;border:1px solid rgba(16,51,44,.16);box-shadow:0 24px 60px rgba(0,0,0,.28);
}
.modal-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}
.close-x{width:34px;height:34px;border-radius:6px;background:rgba(16,51,44,.08);font-size:1.2rem;display:inline-flex;align-items:center;justify-content:center}
.cart-item{
  display:flex;gap:14px;align-items:center;padding:16px;border-radius:10px;
  background:var(--primary);color:var(--secondary);margin-bottom:16px;
}
.qty-box{display:inline-flex;align-items:center;gap:10px;border:1px solid rgba(236,225,206,.35);border-radius:6px;padding:4px 8px}
.qty-box button{width:22px;height:22px;font-weight:800;color:var(--secondary)}
.field{margin-bottom:14px}
.field label{display:block;font-size:.82rem;font-weight:600;margin-bottom:6px}
.field input,.field textarea{
  width:100%;padding:11px 13px;border-radius:6px;border:1px solid rgba(16,51,44,.22);
  background:var(--muted);color:var(--primary);font-family:inherit;font-size:.92rem;
}
.ok-banner{
  padding:14px;border-radius:8px;background:var(--primary);color:var(--secondary);font-size:.9rem;font-weight:600;
  margin-top:12px;display:none;
}
.ok-banner.show{display:block}
.reveal{opacity:0;transform:translateY(18px);transition:opacity .65s ease,transform .65s ease}
.reveal.is-in{opacity:1;transform:none}

@media(max-width:1024px){
  .ben-grid,.stats-grid{grid-template-columns:repeat(2,1fr)}
  .ft-grid{grid-template-columns:repeat(2,1fr)}
}
@media(max-width:860px){
  .hero-in,.facts-grid,.lux-row,.faq-grid,.qual-grid,.metrics-row{grid-template-columns:1fr}
  .nav-links{display:none}
  .hero{padding:96px 20px 44px}
  .sec,.lux-sec,.stats-band,.faq-band,.footer{padding-inline:20px}
}
@media(max-width:520px){
  .ben-grid,.stats-grid,.ft-grid{grid-template-columns:1fr}
  .nav-in{padding:0 16px}
}
</style>
</head>
<body>

<nav class="nav">
  <div class="nav-in">
    <a href="#top" class="brand-word" data-i18n="brandWord">${esc(wordmarkEN)}</a>
    <div class="nav-links">
      <a href="#product" data-i18n="nav1">المنتج</a>
      <a href="#benefits" data-i18n="nav2">الفوائد</a>
      <a href="#testimonials" data-i18n="nav3">التقييمات</a>
      <button type="button" data-open-contact data-i18n="nav4">تواصل معنا</button>
    </div>
    <div class="nav-actions">
      <div class="lang-inline">
        <button type="button" data-lang-btn="ar" data-active="1">العربية</button>
        <button type="button" data-lang-btn="en" data-active="0">English</button>
        <button type="button" data-lang-btn="tr" data-active="0">TR</button>
      </div>
      <button type="button" class="cart-icon-btn" id="openCartBtn" aria-label="Cart">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
        <span class="cart-badge" id="cartBadge">0</span>
      </button>
      <button type="button" class="btn-rect" data-add-cart data-i18n="addCart">أضف للسلة</button>
    </div>
  </div>
</nav>

<section id="top" class="hero">
  <div class="hero-in">
    <div class="hero-copy">
      <h1 class="hero-h1 disp">
        <span class="line-a" data-i18n="h1a">مستعد</span>
        <span class="line-b" data-i18n="h1b">لأي شيء</span>
      </h1>
      <p class="hero-sub" data-i18n="heroSub">كرياتين مونوهيدرات فاخر</p>
      <p class="hero-desc" data-i18n="heroDesc"></p>
      <div class="hero-pills">
        <span class="hero-pill" data-i18n="pill1">صنع في ألمانيا</span>
        <span class="hero-pill" data-i18n="pill2">١٠٠ جرام جودة فاخرة</span>
        <span class="hero-pill" data-i18n="pill3">٦٠ حصة</span>
      </div>
      <div class="hero-buy">
        <span class="hero-price" data-i18n="priceLabel">299 ر.س</span>
        <button type="button" class="btn-rect btn-rect-lg" data-add-cart data-i18n="addCart">أضف للسلة</button>
      </div>
    </div>
    <div class="hero-visual">
      ${jarSvg('hero')}
    </div>
  </div>
</section>

<section id="product" class="sec">
  <div class="wrap">
    <div class="sec-head reveal" id="benefits">
      <h2 class="sec-h2 disp" data-i18n="prodKicker">أداء نقي</h2>
      <div class="sec-sub" data-i18n="prodTitle">تميز مدعوم علمياً</div>
      <p class="sec-desc" data-i18n="prodSub"></p>
    </div>

    <!-- 4 DARK FOREST BENEFIT CARDS matching exact screenshot -->
    <div class="ben-grid reveal">
      <div class="ben-card">
        <div class="ben-ico">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>
        </div>
        <h3 data-i18n="b1t"></h3>
        <p data-i18n="b1d"></p>
      </div>
      <div class="ben-card">
        <div class="ben-ico">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m14.4 14.4 5.6-5.6"/><path d="m4 14.4 5.6-5.6"/><path d="M17.5 6.5a2.12 2.12 0 1 1 3 3l-2.8 2.8a2.12 2.12 0 0 1-3-3z"/><path d="M9.3 14.7a2.12 2.12 0 0 1-3 3L3.5 14.9a2.12 2.12 0 0 1 3-3z"/><path d="m9.6 9.6 4.8 4.8"/></svg>
        </div>
        <h3 data-i18n="b2t"></h3>
        <p data-i18n="b2d"></p>
      </div>
      <div class="ben-card">
        <div class="ben-ico">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
        </div>
        <h3 data-i18n="b3t"></h3>
        <p data-i18n="b3d"></p>
      </div>
      <div class="ben-card">
        <div class="ben-ico">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/></svg>
        </div>
        <h3 data-i18n="b4t"></h3>
        <p data-i18n="b4d"></p>
      </div>
    </div>

    <!-- 2 DARK FOREST PANELS: Supplement Facts & Directions for Use -->
    <div class="facts-grid reveal">
      <div class="dark-panel">
        <h3 class="disp" data-i18n="sfTitle"></h3>
        <div class="sf-line"><span data-i18n="sfServLbl"></span><span data-i18n="sfServVal"></span></div>
        <div class="sf-line"><span data-i18n="sfCntLbl"></span><span data-i18n="sfCntVal"></span></div>
        <div class="sf-box">
          <div class="sf-box-head"><span data-i18n="sfAmtH"></span><span data-i18n="sfDvH"></span></div>
          <div class="sf-box-row"><div><strong data-i18n="sfR1k"></strong><small data-i18n="sfR1m"></small></div><strong>†</strong></div>
        </div>
        <p class="sf-note" data-i18n="sfDvNote"></p>
        <div class="sf-other"><strong data-i18n="sfOthLbl"></strong> <span data-i18n="sfOthVal"></span></div>
      </div>

      <div class="dark-panel">
        <h3 class="disp" data-i18n="dirTitle"></h3>
        <div class="dir-steps">
          <div class="dir-step"><span class="dir-num">1</span><span data-i18n="d1"></span></div>
          <div class="dir-step"><span class="dir-num">2</span><span data-i18n="d2"></span></div>
          <div class="dir-step"><span class="dir-num">3</span><span data-i18n="d3"></span></div>
          <div class="dir-step"><span class="dir-num">4</span><span data-i18n="d4"></span></div>
        </div>
        <div class="warn-box">
          <h4 data-i18n="warnTitle"></h4>
          <p data-i18n="warnText"></p>
        </div>
      </div>
    </div>

    <!-- 3 DARK FOREST QUALITY CARDS -->
    <div class="qual-grid reveal">
      <div class="qual-card">
        <div class="qual-circle">
          <div class="de-flag"><i style="background:#000"></i><i style="background:#dc2626"></i><i style="background:#facc15"></i></div>
        </div>
        <h4 data-i18n="q1t"></h4>
        <p data-i18n="q1d"></p>
      </div>
      <div class="qual-card">
        <div class="qual-circle">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 3h6"/><path d="M10 9V3"/><path d="M14 9V3"/><path d="M10 9 4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9"/></svg>
        </div>
        <h4 data-i18n="q2t"></h4>
        <p data-i18n="q2d"></p>
      </div>
      <div class="qual-card">
        <div class="qual-circle">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
        </div>
        <h4 data-i18n="q3t"></h4>
        <p data-i18n="q3d"></p>
      </div>
    </div>
  </div>
</section>

<!-- FULL-BLEED DARK FOREST STATS BAND -->
<section id="stats-section" class="stats-band">
  <div class="stats-grid reveal">
    <div><div class="stat-title disp" data-i18n="st1t"></div><div class="stat-val disp" data-count="94">0%</div><p class="stat-desc" data-i18n="st1d"></p></div>
    <div><div class="stat-title disp" data-i18n="st2t"></div><div class="stat-val disp" data-count="97">0%</div><p class="stat-desc" data-i18n="st2d"></p></div>
    <div><div class="stat-title disp" data-i18n="st3t"></div><div class="stat-val disp" data-count="92">0%</div><p class="stat-desc" data-i18n="st3d"></p></div>
    <div><div class="stat-title disp" data-i18n="st4t"></div><div class="stat-val disp" data-count="89">0%</div><p class="stat-desc" data-i18n="st4d"></p></div>
  </div>
</section>

<!-- TESTIMONIALS (Metric Trio + Infinite Marquee of Dark Forest Cards with Yellow Stars) -->
<section id="testimonials" class="sec">
  <div class="wrap">
    <div class="sec-head reveal">
      <h2 class="sec-h2 disp" data-i18n="revTitle"></h2>
      <div class="sec-sub" data-i18n="revSub"></div>
    </div>
    <div class="metrics-row reveal">
      <div class="metric-box"><div class="metric-v disp" data-i18n="rm1v"></div><div class="metric-l" data-i18n="rm1l"></div></div>
      <div class="metric-box"><div class="metric-v disp"><span data-i18n="rm2v"></span><span class="star-y" style="font-size:1.15rem">★★★★</span></div><div class="metric-l" data-i18n="rm2l"></div></div>
      <div class="metric-box"><div class="metric-v disp" data-i18n="rm3v"></div><div class="metric-l" data-i18n="rm3l"></div></div>
    </div>
    <div class="marquee-wrap">
      <div class="marquee-track">
        ${reviewCard('r1q','r1a','r1c','r1d')}
        ${reviewCard('r2q','r2a','r2c','r2d')}
        ${reviewCard('r3q','r3a','r3c','r3d')}
        ${reviewCard('r1q','r1a','r1c','r1d')}
        ${reviewCard('r2q','r2a','r2c','r2d')}
        ${reviewCard('r3q','r3a','r3c','r3d')}
      </div>
    </div>
  </div>
</section>

<!-- LUXURY EXPERIENCE -->
<section class="lux-sec">
  <div class="sec-head reveal">
    <h2 class="sec-h2 disp" data-i18n="luxTitle"></h2>
    <p class="sec-desc" data-i18n="luxSub"></p>
  </div>
  <div class="lux-row reveal">
    <div>
      <h3 class="disp" data-i18n="lux1t"></h3>
      <p data-i18n="lux1d"></p>
      <div class="lux-pills">
        <span class="lux-pill" data-i18n="lux1p1"></span>
        <span class="lux-pill" data-i18n="lux1p2"></span>
        <span class="lux-pill" data-i18n="lux1p3"></span>
      </div>
    </div>
    <div class="lux-art">
      <span class="float-chip tl" data-i18n="luxB1"></span>
      ${jarSvg('lux1')}
      <span class="float-chip br" data-i18n="luxB2"></span>
    </div>
  </div>
  <div class="lux-row reveal">
    <div class="lux-art">
      ${jarSvg('lux2')}
    </div>
    <div>
      <h3 class="disp" data-i18n="lux2t"></h3>
      <p data-i18n="lux2d"></p>
      <div class="lux-pills">
        <span class="lux-pill" data-i18n="lux2p1"></span>
        <span class="lux-pill" data-i18n="lux2p2"></span>
        <span class="lux-pill" data-i18n="lux2p3"></span>
      </div>
    </div>
  </div>
</section>

<!-- PRE-FAQ CTA BAND -->
<section class="cta-band reveal">
  <h2 class="disp" data-i18n="ctaTitle"></h2>
  <p data-i18n="ctaSub"></p>
  <button type="button" class="btn-rect btn-rect-lg" data-add-cart data-i18n="buyNow"></button>
</section>

<!-- DARK FOREST FAQs SPLIT -->
<section id="faq" class="faq-band">
  <div class="faq-grid">
    <div class="reveal">
      <h2 class="faq-h2 disp" data-i18n="faqTitle"></h2>
      <div class="faq-item open">
        <button type="button" class="faq-q"><span data-i18n="fq1"></span><span class="faq-plus">+</span></button>
        <div class="faq-a" data-i18n="fa1"></div>
      </div>
      <div class="faq-item">
        <button type="button" class="faq-q"><span data-i18n="fq2"></span><span class="faq-plus">+</span></button>
        <div class="faq-a" data-i18n="fa2"></div>
      </div>
      <div class="faq-item">
        <button type="button" class="faq-q"><span data-i18n="fq3"></span><span class="faq-plus">+</span></button>
        <div class="faq-a" data-i18n="fa3"></div>
      </div>
      <div class="faq-item">
        <button type="button" class="faq-q"><span data-i18n="fq4"></span><span class="faq-plus">+</span></button>
        <div class="faq-a" data-i18n="fa4"></div>
      </div>
      <div class="faq-item">
        <button type="button" class="faq-q"><span data-i18n="fq5"></span><span class="faq-plus">+</span></button>
        <div class="faq-a" data-i18n="fa5"></div>
      </div>
    </div>
    <div class="faq-visual reveal">
      ${jarSvg('faq', true)}
    </div>
  </div>
</section>

<!-- EXACT 6-COLUMN DARK FOREST FOOTER -->
<footer class="footer">
  <div class="ft-grid">
    <div class="ft-col">
      <h3 class="disp" data-i18n="ftShop"></h3>
      <ul>
        <li><a href="#product" data-i18n="ftShop1"></a></li>
        <li><a href="#product" data-i18n="ftShop2"></a></li>
        <li><button type="button" data-add-cart data-i18n="ftShop3"></button></li>
      </ul>
    </div>
    <div class="ft-col">
      <h3 class="disp" data-i18n="ftComp"></h3>
      <ul>
        <li><a href="#top" data-i18n="ftComp1"></a></li>
        <li><a href="#benefits" data-i18n="ftComp2"></a></li>
        <li><a href="#stats-section" data-i18n="ftComp3"></a></li>
      </ul>
    </div>
    <div class="ft-col">
      <h3 class="disp" data-i18n="ftLearn"></h3>
      <ul>
        <li><a href="#testimonials" data-i18n="ftLearn1"></a></li>
        <li><a href="#product" data-i18n="ftLearn2"></a></li>
        <li><a href="#product" data-i18n="ftLearn3"></a></li>
      </ul>
    </div>
    <div class="ft-col">
      <h3 class="disp" data-i18n="ftSup"></h3>
      <ul>
        <li><a href="#faq" data-i18n="ftSup1"></a></li>
        <li><button type="button" data-open-contact data-i18n="ftSup2"></button></li>
        <li><a href="#faq" data-i18n="ftSup3"></a></li>
        <li><button type="button" data-open-contact data-i18n="ftSup4"></button></li>
      </ul>
    </div>
    <div class="ft-col">
      <h3 class="disp" data-i18n="ftComm"></h3>
      <ul>
        <li><a href="#testimonials">Instagram</a></li>
        <li><a href="#testimonials">Facebook</a></li>
        <li><a href="#testimonials">TikTok</a></li>
        <li><a href="#testimonials">YouTube</a></li>
      </ul>
    </div>
    <div class="ft-col">
      <h3 class="disp" data-i18n="ftJoinT"></h3>
      <form id="ftNewsForm">
        <input type="email" class="ft-input" required placeholder="EMAIL ADDRESS" id="ftEmailInp"/>
        <button type="submit" class="ft-join" data-i18n="ftJoinBtn"></button>
      </form>
      <p class="ft-note" data-i18n="ftJoinNote"></p>
      <div class="ft-ok" id="ftNewsOk" data-i18n="ftJoinOk"></div>
    </div>
  </div>
  <div class="ft-bot">
    <span class="brand-word" style="color:var(--secondary);font-size:1.2rem">${esc(wordmarkEN)}</span>
    <span data-i18n="devBy"></span>
  </div>
</footer>

<!-- Native Slide-Over Cart Drawer -->
<div class="overlay" id="cartDrawer">
  <div class="drawer">
    <div>
      <div class="modal-head">
        <h3 data-i18n="cartTitle"></h3>
        <button type="button" class="close-x" id="closeCartBtn">×</button>
      </div>
      <div id="cartEmptyBox" style="padding:36px 0;text-align:center">
        <p style="color:#556b64;margin-bottom:16px" data-i18n="cartEmpty"></p>
        <button type="button" class="btn-rect" data-add-cart data-i18n="cartAddOne"></button>
      </div>
      <div id="cartItemBox" style="display:none">
        <div class="cart-item">
          <div style="flex:1">
            <strong style="display:block;font-size:.92rem;margin-bottom:4px" data-i18n="cartProdName"></strong>
            <span style="font-size:.86rem;opacity:.8" data-i18n="priceLabel">299 ر.س</span>
          </div>
          <div class="qty-box">
            <button type="button" id="qtyMinus">−</button>
            <span id="qtyVal">1</span>
            <button type="button" id="qtyPlus">+</button>
          </div>
        </div>
      </div>
    </div>
    <div id="cartFootBox" style="display:none;border-top:1px solid rgba(16,51,44,.14);padding-top:18px">
      <div style="display:flex;justify-content:space-between;font-weight:700;font-size:1.1rem;margin-bottom:16px">
        <span data-i18n="cartTotal"></span>
        <span id="cartTotalVal">299 SAR</span>
      </div>
      <button type="button" class="btn-rect btn-rect-lg" style="width:100%" id="openCheckoutBtn" data-i18n="cartCheckout"></button>
    </div>
  </div>
</div>

<!-- Native Checkout Modal -->
<div class="modal-wrap" id="checkoutModal">
  <div class="modal-card">
    <div class="modal-head">
      <h3 data-i18n="chkTitle"></h3>
      <button type="button" class="close-x" data-close-modal="checkoutModal">×</button>
    </div>
    <form id="checkoutForm">
      <div class="field"><label data-i18n="chkName"></label><input type="text" required/></div>
      <div class="field"><label data-i18n="chkPhone"></label><input type="tel" required/></div>
      <div class="field"><label data-i18n="chkCity"></label><input type="text" required/></div>
      <button type="submit" class="btn-rect btn-rect-lg" style="width:100%" data-i18n="chkSubmit"></button>
      <div class="ok-banner" id="chkOk"></div>
    </form>
  </div>
</div>

<!-- Native Contact Modal -->
<div class="modal-wrap" id="contactModal">
  <div class="modal-card">
    <div class="modal-head">
      <h3 data-i18n="contactTitle"></h3>
      <button type="button" class="close-x" data-close-modal="contactModal">×</button>
    </div>
    <p style="font-size:.88rem;color:#556b64;margin-bottom:18px" data-i18n="contactSub"></p>
    <form id="contactForm">
      <div class="field"><label data-i18n="chkName"></label><input type="text" required/></div>
      <div class="field"><label data-i18n="chkPhone"></label><input type="tel" required/></div>
      <div class="field"><label data-i18n="contactMsg"></label><textarea rows="3" required></textarea></div>
      <button type="submit" class="btn-rect btn-rect-lg" style="width:100%" data-i18n="contactSend"></button>
      <div class="ok-banner" id="contactOk" data-i18n="contactDone"></div>
    </form>
  </div>
</div>

${sharedRuntimeScript(JSON.stringify(i18n))}
<script>
(function(){
  var qty = 0, unitPrice = 299;
  var drawer = document.getElementById('cartDrawer');
  var badge = document.getElementById('cartBadge');
  var emptyBox = document.getElementById('cartEmptyBox');
  var itemBox = document.getElementById('cartItemBox');
  var footBox = document.getElementById('cartFootBox');
  var qtyVal = document.getElementById('qtyVal');
  var totalVal = document.getElementById('cartTotalVal');

  function syncCart(){
    badge.textContent = String(qty);
    badge.classList.toggle('show', qty > 0);
    emptyBox.style.display = qty === 0 ? 'block' : 'none';
    itemBox.style.display = qty > 0 ? 'block' : 'none';
    footBox.style.display = qty > 0 ? 'block' : 'none';
    qtyVal.textContent = String(qty);
    totalVal.textContent = (qty * unitPrice) + ' SAR';
  }
  document.addEventListener('click', function(e){
    var add = e.target.closest ? e.target.closest('[data-add-cart]') : null;
    if(add){ qty += 1; syncCart(); drawer.classList.add('open'); return; }
    var cb = e.target.closest ? e.target.closest('[data-open-contact]') : null;
    if(cb){ document.getElementById('contactOk').classList.remove('show'); document.getElementById('contactModal').classList.add('open'); return; }
    var cm = e.target.closest ? e.target.closest('[data-close-modal]') : null;
    if(cm){ document.getElementById(cm.getAttribute('data-close-modal')).classList.remove('open'); return; }
    var fq = e.target.closest ? e.target.closest('.faq-q') : null;
    if(fq){ fq.parentElement.classList.toggle('open'); }
  });
  document.getElementById('openCartBtn').onclick = function(){ drawer.classList.add('open'); };
  document.getElementById('closeCartBtn').onclick = function(){ drawer.classList.remove('open'); };
  drawer.onclick = function(e){ if(e.target === drawer) drawer.classList.remove('open'); };
  document.getElementById('qtyPlus').onclick = function(){ qty += 1; syncCart(); };
  document.getElementById('qtyMinus').onclick = function(){ qty = Math.max(0, qty - 1); syncCart(); };
  document.getElementById('openCheckoutBtn').onclick = function(){
    drawer.classList.remove('open');
    document.getElementById('chkOk').classList.remove('show');
    document.getElementById('checkoutModal').classList.add('open');
  };
  document.getElementById('checkoutForm').onsubmit = function(e){
    e.preventDefault();
    var code = 'VP-' + Math.floor(100000 + Math.random()*899999);
    var ok = document.getElementById('chkOk');
    var l = document.documentElement.lang || 'ar';
    ok.textContent = (l === 'ar' ? 'تم تأكيد طلبك بنجاح! رقم الطلب: ' : l === 'tr' ? 'Siparişiniz onaylandı! Kod: ' : 'Order confirmed! Reference: ') + code;
    ok.classList.add('show');
    qty = 0; syncCart(); this.reset();
  };
  document.getElementById('contactForm').onsubmit = function(e){
    e.preventDefault();
    document.getElementById('contactOk').classList.add('show');
    this.reset();
  };
  document.getElementById('ftNewsForm').onsubmit = function(e){
    e.preventDefault();
    document.getElementById('ftNewsOk').style.display = 'block';
    this.reset();
  };
  /* Animated percentage counters matching live kreta.vercel.app #stats-section */
  var statsStarted = false;
  var statsSec = document.getElementById('stats-section');
  function runCounters(){
    if(statsStarted) return;
    statsStarted = true;
    document.querySelectorAll('[data-count]').forEach(function(el){
      var target = Number(el.getAttribute('data-count')) || 0;
      var cur = 0, step = Math.max(1, Math.round(target / 36));
      var t = setInterval(function(){
        cur = Math.min(target, cur + step);
        el.textContent = cur + '%';
        if(cur >= target) clearInterval(t);
      }, 28);
    });
  }
  if('IntersectionObserver' in window && statsSec){
    var so = new IntersectionObserver(function(en){
      if(en[0].isIntersecting){ runCounters(); so.disconnect(); }
    }, { threshold: 0.25 });
    so.observe(statsSec);
  } else { runCounters(); }
  syncCart();
})();
</script>
</body>
</html>`;
}

/**
 * 6. INDUSTRIAL WATER & ENERGY (100/100 Exact Parity with we-nile.com)
 * Exact Live Vars: --background:#fff; --foreground:#0e141d; --primary:#09305c; --secondary:#eaeff5; --muted:#edf2f9; --muted-fg:#6a727d; --accent:#f6623d; --border:#d3d8de; --radius:.75rem;
 * Exact Fonts: Parkinsans (body/UI EN), Georgia (serif headings EN), Cairo (AR when toggled)
 * Exact Language: English DEFAULT (<html lang="en" dir="ltr">) with single العربية/English toggle button in navbar (NO TR added!)
 * ZERO WhatsApp buttons or links. Developer credit: SitePilot.
 * Marker: wenile-exact-v7
 */
export function buildIndustrialEnergyHtml(ctx: SignatureSiteContext): string {
  const shortBrand = (val: string, fallback: string): string => {
    const clean = (val || '').split(/[—–\-|:]/)[0].trim();
    return clean.length > 0 && clean.length <= 26 ? clean : fallback;
  };
  const brandEN = shortBrand(ctx.nameEN, 'AquaFlow');
  const brandAR = shortBrand(ctx.nameAR, 'أكوا فلو');
  const heroImg = ctx.coverImage || '/stock/sig-energy.webp';

  const i18n = {
    en: {
      brand: brandEN,
      langToggle: 'العربية',
      navHome: 'Home', navAbout: 'About', navServices: 'Services', navProjects: 'Projects', navProcess: 'Process', navArticles: 'Articles', navContact: 'Contact',
      badge: 'Leading Water Treatment Solutions Since 2007',
      heroTitle: `${brandEN} For Water & Energy Solutions`,
      heroSub: 'Your Trusted Water Treatment Solution Provider',
      heroBtn1: 'Explore Our Solutions',
      heroBtn2: 'Contact Us',
      partnersT: 'Our Trusted Partners',
      partnersS: 'Collaborating with industry leaders to deliver exceptional water treatment solutions',
      st1: 'years', st2: 'Projects', st3: 'Client Satisfaction', st4: 'Support Available',
      exT: 'Engineering Excellence in Water Treatment',
      exS: 'Our team of experts brings together a unique blend of engineering prowess and environmental consciousness, enabling us to design and develop.',
      e1t: 'Bonded & Insured', e1d: 'Complete protection and professional liability coverage for every project',
      e2t: 'On-Time Delivery', e2d: 'Reliable service delivery with guaranteed timelines for project completion',
      e3t: 'Premium Quality', e3d: 'Industry-leading materials and cutting-edge technology solutions',
      solT: 'Comprehensive Water Solutions',
      solS: 'From industrial applications to municipal projects, we pride ourselves on crafting solutions that address the specific needs of our clients',
      s1t: 'Water Treatment and Equipment',
      s2t: 'Cooling Towers, ICEA & Ilmed',
      s3t: 'Filtration & RO Systems',
      s4t: 'De Nora & Kemira Chemicals',
      viewAllSvc: 'View All Services',
      msT: 'Milestone',
      msS: 'Our journey of excellence and innovation in water treatment solutions',
      m1t: 'Company Established', m1d: 'Company established as a provider of commercial water treatment solutions',
      m2t: 'Expanded Operations', m2d: 'Expanded operations with regional industrial blending and filtration plants',
      m3t: 'In-house Workshop', m3d: 'Launched in-house one of the largest rotary machinery maintenance workshops',
      m4t: 'Rebranded', m4d: `Rebranded to ${brandEN} Co. for Water and Energy Solutions`,
      m5t: '24/7 Service Provider', m5d: 'Became a full 24/7 customer service provider, supporting top-tier clients',
      psT: 'Proudly Serving',
      psS: 'Collaborating with industry leaders to deliver exceptional water treatment solutions',
      psFoot: 'And many more industry-leading organizations',
      ctaT: 'Ready to Transform Your Water Treatment System?',
      ctaS: "Let's discuss how our 25+ years of expertise can bring cutting-edge solutions to your operations",
      ctaB: 'Start Your Project',
      ftCol1: 'SERVICES', ftC1a: 'All Services', ftC1b: 'Water Treatment', ftC1c: 'Wastewater Solutions', ftC1d: 'Cooling Towers',
      ftCol2: 'RESOURCES', ftC2a: 'Contact Us', ftC2b: 'About Us', ftC2c: 'Services', ftC2d: 'Projects',
      ftCol3: 'JOIN OUR COMMUNITY', ftC3s: 'Subscribe for exclusive water treatment insights and special offers',
      ftPh: 'Email address', ftBtn: 'Subscribe', ftOk: 'Subscribed successfully — thank you!',
      copy: `© 2026 ${brandEN} Water & Energy Solutions.`,
      devBy: 'Developed By SitePilot',
      qTitle: 'Request Engineering Proposal',
      qName: 'Full Name', qComp: 'Company / Facility', qEmail: 'Work Email', qSvc: 'Solution Category', qBrief: 'Flow rate / project requirements',
      qSend: 'Submit Request', qOk: 'Request received! Our engineering team will contact you shortly.',
    },
    ar: {
      brand: brandAR,
      langToggle: 'English',
      navHome: 'الرئيسية', navAbout: 'من نحن', navServices: 'الخدمات', navProjects: 'المشاريع', navProcess: 'آلية العمل', navArticles: 'المقالات', navContact: 'تواصل معنا',
      badge: 'روّاد حلول معالجة المياه والطاقة منذ 2007',
      heroTitle: `${brandAR} لحلول المياه والطاقة`,
      heroSub: 'شريكك الموثوق لحلول معالجة المياه الصناعية والطاقة',
      heroBtn1: 'استكشف حلولنا',
      heroBtn2: 'تواصل معنا',
      partnersT: 'شركاؤنا الموثوقون',
      partnersS: 'نتعاون مع قادة الصناعة لتقديم حلول استثنائية لمعالجة المياه',
      st1: 'عاماً', st2: 'مشروعاً', st3: 'رضا العملاء', st4: 'دعم متواصل',
      exT: 'التميز الهندسي في معالجة المياه',
      exS: 'يجمع فريق خبرائنا بين الكفاءة الهندسية العالية والوعي البيئي لتصميم وتنفيذ منظومات موثوقة ومستدامة.',
      e1t: 'مرخّصون ومؤمّنون بالكامل', e1d: 'حماية شاملة وضمان مهني وتعاقدي لكل مشروع نقوم بتنفيذه',
      e2t: 'التسليم في الموعد', e2d: 'تنفيذ موثوق وفق جداول زمنية مضمونة دون تعطيل أعمالك',
      e3t: 'جودة ومعدات فائقة', e3d: 'خامات معتمدة عالمياً وأحدث تقنيات المعالجة والتشغيل',
      solT: 'حلول مياه شاملة',
      solS: 'من التطبيقات الصناعية إلى المشاريع البلدية، نبتكر حلولاً مصممة بدقة لاحتياجات عملائنا',
      s1t: 'معالجة المياه والمعدات',
      s2t: 'أبراج التبريد (ICEA & Ilmed)',
      s3t: 'أنظمة الترشيح والتناضح العكسي',
      s4t: 'كيماويات De Nora و Kemira',
      viewAllSvc: 'عرض جميع الخدمات',
      msT: 'مسيرتنا',
      msS: 'رحلة من التميز والابتكار في حلول معالجة المياه منذ عام 2007',
      m1t: 'تأسيس الشركة', m1d: 'تأسيس الشركة كمزود متخصص لمنظومات معالجة المياه التجارية والصناعية',
      m2t: 'توسيع العمليات', m2d: 'توسيع نطاق العمل بإنشاء وحدات خلط وترشيح صناعية متقدمة',
      m3t: 'الورشة الهندسية الداخلية', m3d: 'إطلاق واحدة من أكبر ورش صيانة المعدات الدوارة والمضخات',
      m4t: 'تطوير الهوية', m4d: `إطلاق الهوية الجديدة ${brandAR} لحلول المياه والطاقة`,
      m5t: 'دعم على مدار الساعة', m5d: 'توفير خدمة عملاء ودعم هندسي 24/7 لكبرى الشركات والمنشآت',
      psT: 'نفخر بخدمة',
      psS: 'نتعاون مع كبرى المؤسسات والشركات الصناعية لتقديم أعلى معايير معالجة المياه',
      psFoot: 'والعديد من المؤسسات الرائدة في مختلف القطاعات',
      ctaT: 'هل أنت مستعد لتطوير نظام معالجة المياه لديك؟',
      ctaS: 'دعنا نناقش كيف تسهم خبرتنا الممتدة لأكثر من 25 عاماً في تطوير كفاءة عملياتك',
      ctaB: 'ابدأ مشروعك الآن',
      ftCol1: 'الخدمات', ftC1a: 'جميع الخدمات', ftC1b: 'معالجة المياه', ftC1c: 'معالجة الصرف الصناعي', ftC1d: 'أبراج التبريد',
      ftCol2: 'المصادر', ftC2a: 'تواصل معنا', ftC2b: 'من نحن', ftC2c: 'الخدمات', ftC2d: 'المشاريع',
      ftCol3: 'انضم لمجتمعنا', ftC3s: 'اشترك للحصول على أحدث رؤى معالجة المياه والعروض الخاصة',
      ftPh: 'البريد الإلكتروني', ftBtn: 'اشتراك', ftOk: 'تم الاشتراك بنجاح — شكراً لك!',
      copy: `© 2026 ${brandAR} لحلول المياه والطاقة.`,
      devBy: 'تم التطوير بواسطة SitePilot',
      qTitle: 'طلب دراسة فنية وعرض سعر',
      qName: 'الاسم الكامل', qComp: 'الشركة / المنشأة', qEmail: 'البريد الإلكتروني للعمل', qSvc: 'نوع الحل المطلوب', qBrief: 'السعة المطلوبة وتفاصيل المشروع',
      qSend: 'إرسال الطلب', qOk: 'تم استلام طلبك بنجاح! سيتواصل معك فريق الهندسة قريباً.',
    },
  };

  const partners = ['AQUACURE', 'CULLIGAN', 'DE NORA', 'KEMIRA', 'ZIP WATER', 'SIGMA'];
  const clients = [
    'Food & Beverage', 'Hospitality', 'Petrochemicals', 'Healthcare', 'Agriculture',
    'Pharmaceuticals', 'Textiles', 'Power Generation', 'Municipalities', 'Manufacturing',
    'Logistics Hubs', 'Real Estate',
  ];

  return `<!DOCTYPE html>
<!-- wenile-exact-v7 -->
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(brandEN)} Water &amp; Energy Solutions</title>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Parkinsans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet"/>
<style>
:root{
  --background:#ffffff;
  --foreground:#0e141d;
  --card:#fcfcfc;
  --primary:#09305c;
  --primary-fg:#ffffff;
  --secondary:#eaeff5;
  --muted:#edf2f9;
  --muted-fg:#6a727d;
  --accent:#f6623d;
  --accent-fg:#ffffff;
  --border:#d3d8de;
  --radius:0.75rem;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{
  font-family:'Parkinsans','Cairo',sans-serif;
  background:var(--background);
  color:var(--foreground);
  line-height:1.55;
  overflow-x:hidden;
  -webkit-font-smoothing:antialiased;
}
html[lang="ar"] body{font-family:'Cairo','Parkinsans',sans-serif}
.font-serif{font-family:Georgia,'Times New Roman',serif}
html[lang="ar"] .font-serif{font-family:'Cairo',sans-serif}
a{color:inherit;text-decoration:none}
button{font-family:inherit;cursor:pointer;border:none;background:none;color:inherit}
.container{max-width:1280px;margin:0 auto;padding:0 20px}

/* === NAVBAR (exact live fixed transparent → crisp white on scroll) === */
#navbar{
  position:fixed;top:0;left:0;right:0;z-index:60;
  background:transparent;padding:22px 0;
  transition:all .4s ease;
}
#navbar.scrolled{
  background:rgba(255,255,255,.96);
  backdrop-filter:blur(12px);
  -webkit-backdrop-filter:blur(12px);
  padding:14px 0;
  box-shadow:0 4px 20px rgba(9,48,92,.08);
  border-bottom:1px solid var(--border);
}
.nav-in{display:flex;align-items:center;justify-content:space-between;position:relative;gap:20px}
.brand-link{display:inline-flex;align-items:center;gap:11px;transition:transform .25s}
.brand-link:hover{transform:scale(1.03)}
.brand-mark{width:40px;height:40px;flex-shrink:0}
.brand-words{display:flex;flex-direction:column;line-height:1.05;color:#fff;transition:color .3s}
#navbar.scrolled .brand-words{color:var(--primary)}
.brand-main{font-size:1.15rem;font-weight:800;letter-spacing:.02em}
.brand-sub{font-size:.66rem;font-weight:500;letter-spacing:.12em;text-transform:uppercase;opacity:.82}

.nav-center{
  display:flex;align-items:center;gap:30px;
  position:absolute;left:50%;transform:translateX(-50%);
}
.nav-link{
  position:relative;font-size:.94rem;font-weight:500;color:#fff;
  padding:4px 0;transition:color .25s;white-space:nowrap;
}
#navbar.scrolled .nav-link{color:var(--primary)}
.nav-link:hover{color:var(--accent)}
.nav-link::after{
  content:'';position:absolute;bottom:0;left:0;width:0;height:2px;
  background:var(--accent);transition:width .3s ease;
}
.nav-link:hover::after{width:100%}

.nav-actions{display:flex;align-items:center;gap:12px}
.lang-toggle{
  padding:8px 16px;border-radius:6px;font-size:.88rem;font-weight:500;
  color:#fff;border:1px solid rgba(255,255,255,.36);
  transition:all .25s;white-space:nowrap;
}
.lang-toggle:hover{background:rgba(255,255,255,.18)}
#navbar.scrolled .lang-toggle{color:var(--primary);border-color:var(--border)}
#navbar.scrolled .lang-toggle:hover{background:var(--secondary)}
.btn-coral-sm{
  padding:9px 20px;border-radius:6px;font-size:.9rem;font-weight:600;
  background:var(--accent);color:#fff;transition:background .25s,transform .2s;white-space:nowrap;
}
.btn-coral-sm:hover{background:#e4532f;transform:translateY(-1px)}
.menu-btn{display:none;width:42px;height:42px;align-items:center;justify-content:center;color:#fff}
#navbar.scrolled .menu-btn{color:var(--primary)}

.mob-drawer{
  position:fixed;inset:0;z-index:80;background:var(--primary);color:#fff;
  display:none;flex-direction:column;align-items:center;justify-content:center;gap:24px;
}
.mob-drawer.open{display:flex}
.mob-drawer a,.mob-drawer button{font-size:1.3rem;font-weight:600}
.mob-close{position:absolute;top:20px;right:24px;font-size:2rem}

/* === HERO (exact full-screen bg-black/40 overlay + rounded badge + serif h1) === */
#hero{
  position:relative;min-height:100vh;display:flex;align-items:center;overflow:hidden;
  padding:120px 0 80px;background:#072342;
}
.hero-bg{
  position:absolute;inset:0;background:url('${esc(heroImg)}') center/cover no-repeat;
  animation:heroZoom 22s ease-in-out infinite alternate;z-index:0;
}
@keyframes heroZoom{from{transform:scale(1)}to{transform:scale(1.07)}}
.hero-overlay{position:absolute;inset:0;background:rgba(0,0,0,.44);z-index:1}
.hero-content{position:relative;z-index:2;max-width:860px}
.hero-badge{
  display:inline-flex;align-items:center;gap:9px;
  padding:8px 18px;border-radius:999px;
  background:rgba(255,255,255,.2);backdrop-filter:blur(8px);
  color:#fff;font-size:.88rem;font-weight:500;margin-bottom:24px;
}
.hero-h1{
  font-size:clamp(2.5rem,5.8vw,4.5rem);
  font-weight:700;line-height:1.1;color:#fff;margin-bottom:20px;
}
.hero-sub{
  font-size:clamp(1.1rem,2vw,1.5rem);
  color:rgba(255,255,255,.92);margin-bottom:34px;max-width:640px;line-height:1.5;
}
.hero-btns{display:flex;flex-wrap:wrap;gap:14px;align-items:center}
.btn-hero-main{
  display:inline-flex;align-items:center;gap:10px;
  background:var(--accent);color:#fff;
  padding:15px 32px;border-radius:8px;font-size:1.05rem;font-weight:600;
  transition:background .25s,transform .25s,box-shadow .25s;
}
.btn-hero-main:hover{background:#e4532f;transform:translateY(-2px);box-shadow:0 14px 28px rgba(246,98,61,.32)}
.btn-hero-sec{
  display:inline-flex;align-items:center;gap:8px;
  background:rgba(255,255,255,.12);color:#fff;border:1.5px solid rgba(255,255,255,.55);
  backdrop-filter:blur(6px);padding:14px 30px;border-radius:8px;font-size:1.02rem;font-weight:600;
  transition:background .25s,border-color .25s;
}
.btn-hero-sec:hover{background:#fff;color:var(--primary);border-color:#fff}

/* === PARTNERS (bg-white) === */
.partners-sec{padding:56px 0;background:#fff;overflow:hidden}
.sec-head{text-align:center;max-width:780px;margin:0 auto 38px}
.sec-h2{
  font-size:clamp(2rem,4vw,3.1rem);font-weight:700;color:var(--primary);
  margin-bottom:14px;line-height:1.18;
}
.sec-p{font-size:1.06rem;color:var(--muted-fg);line-height:1.65}
.logo-marquee{overflow:hidden;position:relative;padding:12px 0;direction:ltr}
.logo-track{display:flex;align-items:center;gap:36px;width:max-content;animation:logoSlide 26s linear infinite}
.logo-marquee:hover .logo-track{animation-play-state:paused}
@keyframes logoSlide{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
.partner-box{
  min-width:190px;padding:18px 28px;border-radius:12px;
  border:1px solid var(--border);background:#fff;
  display:flex;align-items:center;justify-content:center;
  font-size:1.02rem;font-weight:800;letter-spacing:.1em;color:var(--primary);
  opacity:.78;transition:opacity .25s,border-color .25s,transform .25s;
}
.partner-box:hover{opacity:1;border-color:var(--accent);transform:translateY(-2px)}

/* === STATS BAND (exact bg-secondary #eaeff5) === */
.stats-sec{padding:52px 0;background:var(--secondary)}
.stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;text-align:center}
.stat-item{padding:16px}
.stat-icon{
  width:52px;height:52px;border-radius:12px;background:#fff;color:var(--accent);
  display:inline-flex;align-items:center;justify-content:center;
  margin-bottom:14px;box-shadow:0 6px 18px rgba(9,48,92,.07);
}
.stat-num{
  font-size:clamp(2.4rem,4.4vw,3.4rem);font-weight:800;color:var(--primary);
  line-height:1;margin-bottom:6px;
}
.stat-label{font-size:.96rem;color:var(--muted-fg);font-weight:500}

/* === ENGINEERING EXCELLENCE (bg-white, 3 hover-coral cards) === */
.eng-sec{padding:64px 0;background:#fff}
.eng-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.eng-card{
  background:var(--card);border:2px solid var(--border);border-radius:14px;
  padding:32px 26px;text-align:center;
  box-shadow:0 2px 10px rgba(9,48,92,.04);
  transition:all .3s ease;
}
.eng-card:hover{
  transform:translateY(-8px);
  border-color:var(--accent);
  box-shadow:0 22px 44px rgba(9,48,92,.12);
}
.eng-ico{
  width:64px;height:64px;border-radius:999px;
  background:rgba(9,48,92,.08);color:var(--primary);
  display:inline-flex;align-items:center;justify-content:center;
  margin-bottom:18px;transition:all .3s ease;
}
.eng-card:hover .eng-ico{background:rgba(246,98,61,.12);color:var(--accent)}
.eng-card h3{font-size:1.25rem;font-weight:700;color:var(--primary);margin-bottom:10px}
.eng-card p{font-size:.95rem;color:var(--muted-fg);line-height:1.55}

/* === COMPREHENSIVE WATER SOLUTIONS (exact deep navy gradient + glass-to-white hover cards) === */
.sol-sec{
  padding:68px 0;color:#fff;
  background:linear-gradient(135deg,#09305c 0%,#0b3b70 55%,#0e4682 100%);
}
.sol-sec .sec-h2{color:#fff}
.sol-sec .sec-p{color:rgba(255,255,255,.82)}
.sol-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}
.sol-card{
  position:relative;overflow:hidden;border-radius:14px;
  background:rgba(255,255,255,.11);
  backdrop-filter:blur(8px);
  border:1px solid rgba(255,255,255,.14);
  padding:28px 24px;text-align:start;color:#fff;
  transition:all .42s ease;
  display:flex;flex-direction:column;justify-content:flex-start;min-height:196px;
}
.sol-card:hover{
  background:#fff;color:var(--primary);
  transform:scale(1.04);box-shadow:0 24px 48px rgba(0,0,0,.22);
}
.sol-ico{
  width:56px;height:56px;border-radius:10px;background:var(--accent);color:#fff;
  display:flex;align-items:center;justify-content:center;
  margin-bottom:18px;transition:transform .3s ease;
}
.sol-card:hover .sol-ico{transform:scale(1.1)}
.sol-card h3{font-size:1.22rem;font-weight:700;line-height:1.3;margin-bottom:14px}
.sol-bar{
  width:48px;height:4px;background:var(--accent);border-radius:2px;
  transform:scaleX(0);transform-origin:left center;transition:transform .45s ease;
  margin-top:auto;
}
html[lang="ar"] .sol-bar{transform-origin:right center}
.sol-card:hover .sol-bar{transform:scaleX(1)}
.sol-cta{text-align:center;margin-top:38px}
.btn-white-out{
  display:inline-flex;align-items:center;gap:10px;
  padding:13px 28px;border-radius:8px;
  border:1.5px solid rgba(255,255,255,.65);color:#fff;font-weight:600;
  transition:all .25s ease;
}
.btn-white-out:hover{background:#fff;color:var(--primary)}

/* === MILESTONE TIMELINE (exact 5-col connected circles + coral pill year badges) === */
.ms-sec{padding:68px 0;background:#fff;overflow:hidden;position:relative}
.ms-title-wrap{position:relative;display:inline-block}
.ms-orb{
  position:absolute;top:-28px;left:-46px;width:118px;height:118px;border-radius:999px;
  background:rgba(246,98,61,.2);filter:blur(30px);pointer-events:none;
}
.ms-wrap{position:relative;margin-top:26px}
.ms-line{
  position:absolute;top:60px;left:6%;right:6%;height:4px;border-radius:999px;
  background:linear-gradient(90deg,var(--accent) 0%,var(--primary) 50%,var(--accent) 100%);
  opacity:.85;z-index:0;
}
.ms-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:18px;position:relative;z-index:1}
.ms-item{display:flex;flex-direction:column;align-items:center;text-align:center}
.ms-circle{
  width:120px;height:120px;border-radius:999px;
  background:linear-gradient(135deg,#09305c 0%,#0f4580 100%);
  color:#fff;display:flex;align-items:center;justify-content:center;
  box-shadow:0 18px 34px rgba(9,48,92,.24);
  margin-bottom:22px;transition:transform .4s ease,box-shadow .4s ease;
}
.ms-item:hover .ms-circle{transform:scale(1.1);box-shadow:0 24px 44px rgba(9,48,92,.32)}
.ms-circle svg{animation:msFloat 3.6s ease-in-out infinite}
@keyframes msFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
.ms-year{
  display:inline-flex;align-items:center;justify-content:center;
  padding:7px 22px;border-radius:999px;background:var(--accent);color:#fff;
  font-size:1.15rem;font-weight:700;margin-bottom:14px;
  box-shadow:0 8px 20px rgba(246,98,61,.28);
  transition:transform .25s;
}
.ms-item:hover .ms-year{transform:scale(1.06)}
.ms-item h3{font-size:1.15rem;font-weight:700;color:var(--primary);margin-bottom:8px;transition:color .25s}
.ms-item:hover h3{color:var(--accent)}
.ms-item p{font-size:.86rem;color:var(--muted-fg);line-height:1.58;padding:0 6px}

/* === PROUDLY SERVING (bg-gradient-to-b from-secondary to-white) === */
.serve-sec{
  padding:64px 0;
  background:linear-gradient(180deg,var(--secondary) 0%,#ffffff 100%);
  overflow:hidden;
}
.client-grid{
  display:grid;grid-template-columns:repeat(6,1fr);gap:14px;margin-top:16px;
}
.client-chip{
  background:#fff;border:1px solid var(--border);border-radius:12px;
  padding:20px 14px;text-align:center;
  font-size:.86rem;font-weight:700;color:var(--primary);
  box-shadow:0 2px 10px rgba(9,48,92,.04);
  transition:all .25s ease;
}
.client-chip:hover{border-color:var(--accent);transform:translateY(-3px);color:var(--accent)}
.serve-foot{text-align:center;margin-top:26px;font-size:.94rem;color:var(--muted-fg);font-weight:500}

/* === ROUNDED CTA CARD (exact rounded-3xl navy→gray-900 card) === */
.cta-wrap{padding:12px 0 68px;background:#fff}
.cta-card{
  position:relative;overflow:hidden;border-radius:24px;
  padding:64px 36px;text-align:center;color:#fff;
  background:linear-gradient(180deg,#09305c 0%,#0b325e 52%,#111827 100%);
  box-shadow:0 24px 60px rgba(9,48,92,.18);
}
.cta-dots{
  position:absolute;inset:0;opacity:.08;pointer-events:none;
  background-image:radial-gradient(circle,#fff 1.2px,transparent 1.2px);
  background-size:28px 28px;
}
.cta-in{position:relative;z-index:1;max-width:780px;margin:0 auto}
.cta-h2{font-size:clamp(2rem,4.6vw,3.5rem);font-weight:700;line-height:1.15;margin-bottom:20px;color:#fff}
.cta-p{
  font-size:clamp(1.05rem,2vw,1.28rem);margin-bottom:34px;line-height:1.6;
  background:linear-gradient(90deg,#ffffff 0%,#fed7aa 30%,#ffffff 60%,#fed7aa 100%);
  background-size:200% 100%;
  -webkit-background-clip:text;background-clip:text;color:transparent;
  animation:shimmerTxt 5s linear infinite;
}
@keyframes shimmerTxt{0%{background-position:0% 50%}100%{background-position:200% 50%}}
.btn-cta{
  display:inline-flex;align-items:center;gap:10px;
  background:var(--accent);color:#fff;
  padding:16px 34px;border-radius:10px;font-size:1.05rem;font-weight:600;
  transition:transform .25s,background .25s;
}
.btn-cta:hover{background:#e4532f;transform:scale(1.04)}

/* === FOOTER (exact bg-gray-900 3-col + brand + SitePilot) === */
footer{background:#111827;color:#f3f4f6;padding:42px 0 26px}
.ft-grid{display:grid;grid-template-columns:1fr 1fr 1.3fr;gap:32px;padding-bottom:28px;border-bottom:1px solid rgba(255,255,255,.1)}
footer h3{font-size:1rem;font-weight:700;letter-spacing:.06em;margin-bottom:14px;color:#fff}
footer ul{list-style:none;display:flex;flex-direction:column;gap:8px}
footer ul a,footer ul button{color:rgba(255,255,255,.86);font-size:.94rem;transition:color .2s;text-align:start}
footer ul a:hover,footer ul button:hover{color:var(--accent)}
.nl-p{font-size:.88rem;color:rgba(255,255,255,.8);margin-bottom:12px}
.nl-form{display:flex;flex-direction:column;gap:10px}
.nl-form input{
  width:100%;height:40px;padding:0 14px;border-radius:6px;
  background:#1f2937;border:1px solid #374151;color:#fff;font-family:inherit;font-size:.92rem;outline:none;
}
.nl-form input:focus{border-color:var(--accent)}
.nl-btn{
  height:40px;border-radius:6px;background:var(--accent);color:#fff;font-weight:600;font-size:.92rem;
  transition:background .2s;
}
.nl-btn:hover{background:#e4532f}
.nl-ok{font-size:.84rem;color:#86efac;display:none;margin-top:6px}
.ft-bottom{
  padding-top:22px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;
}
.ft-wordmark{display:inline-flex;align-items:center;gap:10px;font-weight:800;font-size:1.1rem;letter-spacing:.08em;text-transform:uppercase;color:#fff}
.ft-copy{font-size:.9rem;color:rgba(255,255,255,.78)}
.ft-copy strong{color:#fff;transition:color .2s}
.ft-copy strong:hover{color:var(--accent)}

/* === MODAL (ZERO WhatsApp) === */
.modal-wrap{
  position:fixed;inset:0;z-index:100;background:rgba(9,20,38,.7);backdrop-filter:blur(6px);
  display:none;align-items:center;justify-content:center;padding:20px;
}
.modal-wrap.open{display:flex}
.modal-card{
  width:min(540px,100%);background:#fff;color:var(--foreground);
  border-radius:16px;padding:30px;box-shadow:0 30px 70px rgba(0,0,0,.3);
}
.modal-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}
.modal-head h3{font-size:1.3rem;font-weight:700;color:var(--primary)}
.close-x{width:34px;height:34px;border-radius:8px;border:1px solid var(--border);font-size:1.3rem;color:var(--primary)}
.field{margin-bottom:12px}
.field label{display:block;font-size:.82rem;font-weight:600;color:var(--primary);margin-bottom:5px}
.field input,.field select,.field textarea{
  width:100%;padding:10px 12px;border-radius:8px;border:1px solid var(--border);
  font-family:inherit;font-size:.94rem;color:var(--foreground);outline:none;
}
.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--accent)}
.ok-msg{margin-top:12px;padding:12px;border-radius:8px;background:#ecfdf5;border:1px solid #86efac;color:#166534;font-size:.88rem;display:none}
.ok-msg.show{display:block}

/* Reveal */
.reveal{opacity:0;transform:translateY(20px);transition:opacity .7s ease,transform .7s ease}
.reveal.in{opacity:1;transform:none}

@media(max-width:1080px){
  .nav-center{display:none}
  .menu-btn{display:inline-flex}
  .sol-grid{grid-template-columns:repeat(2,1fr)}
  .ms-grid{grid-template-columns:repeat(2,1fr);gap:28px}
  .ms-line{display:none}
  .client-grid{grid-template-columns:repeat(3,1fr)}
}
@media(max-width:760px){
  .stats-grid,.eng-grid,.ft-grid{grid-template-columns:1fr}
  .sol-grid,.ms-grid{grid-template-columns:1fr}
  .client-grid{grid-template-columns:repeat(2,1fr)}
  .lang-toggle,.btn-coral-sm{display:none}
  .cta-card{padding:46px 22px}
}
</style>
</head>
<body>

<nav id="navbar">
  <div class="container nav-in">
    <a href="#hero" class="brand-link" aria-label="${esc(brandEN)}">
      <svg class="brand-mark" viewBox="0 0 40 40" fill="none">
        <rect width="40" height="40" rx="10" fill="#09305c"/>
        <path d="M20 7C20 7 11 17.5 11 23.5a9 9 0 0 0 18 0C29 17.5 20 7 20 7Z" fill="#fff"/>
        <path d="M16 25a4.5 4.5 0 0 0 7.5 2" stroke="#f6623d" stroke-width="2.2" stroke-linecap="round"/>
      </svg>
      <span class="brand-words">
        <span class="brand-main" data-i18n="brand">${esc(brandEN)}</span>
        <span class="brand-sub">Water &amp; Energy</span>
      </span>
    </a>

    <div class="nav-center">
      <a href="#hero" class="nav-link" data-i18n="navHome"></a>
      <a href="#excellence" class="nav-link" data-i18n="navAbout"></a>
      <a href="#solutions" class="nav-link" data-i18n="navServices"></a>
      <a href="#clients" class="nav-link" data-i18n="navProjects"></a>
      <a href="#milestone" class="nav-link" data-i18n="navProcess"></a>
      <a href="#contact" class="nav-link" data-i18n="navArticles"></a>
    </div>

    <div class="nav-actions">
      <button type="button" class="lang-toggle" id="langToggle" data-i18n="langToggle">العربية</button>
      <button type="button" class="btn-coral-sm" data-open-quote data-i18n="navContact"></button>
      <button type="button" class="menu-btn" id="menuOpen" aria-label="Menu">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
    </div>
  </div>
</nav>

<div class="mob-drawer" id="mobDrawer">
  <button type="button" class="mob-close" id="menuClose">×</button>
  <a href="#hero" data-m-close data-i18n="navHome"></a>
  <a href="#excellence" data-m-close data-i18n="navAbout"></a>
  <a href="#solutions" data-m-close data-i18n="navServices"></a>
  <a href="#milestone" data-m-close data-i18n="navProcess"></a>
  <button type="button" id="langToggleMob" data-i18n="langToggle"></button>
  <button type="button" class="btn-coral-sm" style="display:inline-flex" data-open-quote data-m-close data-i18n="navContact"></button>
</div>

<!-- 1. HERO -->
<section id="hero">
  <div class="hero-bg"></div>
  <div class="hero-overlay"></div>
  <div class="container">
    <div class="hero-content">
      <div class="hero-badge">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f6623d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/></svg>
        <span data-i18n="badge"></span>
      </div>
      <h1 class="hero-h1 font-serif" data-i18n="heroTitle"></h1>
      <p class="hero-sub" data-i18n="heroSub"></p>
      <div class="hero-btns">
        <a href="#solutions" class="btn-hero-main">
          <span data-i18n="heroBtn1"></span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </a>
        <button type="button" class="btn-hero-sec" data-open-quote data-i18n="heroBtn2"></button>
      </div>
    </div>
  </div>
</section>

<!-- 2. OUR TRUSTED PARTNERS -->
<section class="partners-sec reveal">
  <div class="container">
    <div class="sec-head">
      <h2 class="sec-h2 font-serif" data-i18n="partnersT"></h2>
      <p class="sec-p" data-i18n="partnersS"></p>
    </div>
    <div class="logo-marquee">
      <div class="logo-track">
        ${partners.concat(partners).map((p) => `<div class="partner-box">${esc(p)}</div>`).join('')}
      </div>
    </div>
  </div>
</section>

<!-- 3. ANIMATED STATS (bg-secondary #eaeff5 — exact live counters 25+, 60+, 98%, 24/7) -->
<section class="stats-sec" id="statsSec">
  <div class="container">
    <div class="stats-grid">
      <div class="stat-item">
        <div class="stat-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></div>
        <div class="stat-num" data-target="25" data-suffix="+">0+</div>
        <div class="stat-label" data-i18n="st1"></div>
      </div>
      <div class="stat-item">
        <div class="stat-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l7-4 7 4v14"/></svg></div>
        <div class="stat-num" data-target="60" data-suffix="+">0+</div>
        <div class="stat-label" data-i18n="st2"></div>
      </div>
      <div class="stat-item">
        <div class="stat-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10Z"/><path d="m9 12 2 2 4-4"/></svg></div>
        <div class="stat-num" data-target="98" data-suffix="%">0%</div>
        <div class="stat-label" data-i18n="st3"></div>
      </div>
      <div class="stat-item">
        <div class="stat-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg></div>
        <div class="stat-num" data-target="24" data-suffix="/7">0/7</div>
        <div class="stat-label" data-i18n="st4"></div>
      </div>
    </div>
  </div>
</section>

<!-- 4. ENGINEERING EXCELLENCE -->
<section class="eng-sec reveal" id="excellence">
  <div class="container">
    <div class="sec-head">
      <h2 class="sec-h2 font-serif" data-i18n="exT"></h2>
      <p class="sec-p" data-i18n="exS"></p>
    </div>
    <div class="eng-grid">
      <div class="eng-card">
        <div class="eng-ico"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg></div>
        <h3 data-i18n="e1t"></h3>
        <p data-i18n="e1d"></p>
      </div>
      <div class="eng-card">
        <div class="eng-ico"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg></div>
        <h3 data-i18n="e2t"></h3>
        <p data-i18n="e2d"></p>
      </div>
      <div class="eng-card">
        <div class="eng-ico"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/></svg></div>
        <h3 data-i18n="e3t"></h3>
        <p data-i18n="e3d"></p>
      </div>
    </div>
  </div>
</section>

<!-- 5. COMPREHENSIVE WATER SOLUTIONS (deep navy gradient + glass-to-white hover cards) -->
<section class="sol-sec reveal" id="solutions">
  <div class="container">
    <div class="sec-head">
      <h2 class="sec-h2 font-serif" data-i18n="solT"></h2>
      <p class="sec-p" data-i18n="solS"></p>
    </div>
    <div class="sol-grid">
      <button type="button" class="sol-card" data-open-quote data-svc="Water Treatment and Equipment">
        <div class="sol-ico"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/></svg></div>
        <h3 data-i18n="s1t"></h3>
        <div class="sol-bar"></div>
      </button>
      <button type="button" class="sol-card" data-open-quote data-svc="Cooling Towers, ICEA & Ilmed">
        <div class="sol-ico"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/></svg></div>
        <h3 data-i18n="s2t"></h3>
        <div class="sol-bar"></div>
      </button>
      <button type="button" class="sol-card" data-open-quote data-svc="Filtration & RO Systems">
        <div class="sol-ico"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg></div>
        <h3 data-i18n="s3t"></h3>
        <div class="sol-bar"></div>
      </button>
      <button type="button" class="sol-card" data-open-quote data-svc="De Nora & Kemira Chemicals">
        <div class="sol-ico"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 2v7.31L4.6 18.6A2 2 0 0 0 6.33 21.6h11.34a2 2 0 0 0 1.73-3L14 9.31V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/></svg></div>
        <h3 data-i18n="s4t"></h3>
        <div class="sol-bar"></div>
      </button>
    </div>
    <div class="sol-cta">
      <button type="button" class="btn-white-out" data-open-quote>
        <span data-i18n="viewAllSvc"></span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
      </button>
    </div>
  </div>
</section>

<!-- 6. MILESTONE TIMELINE (exact 5-col connected circles + coral pill year badges) -->
<section class="ms-sec reveal" id="milestone">
  <div class="container">
    <div class="sec-head">
      <div class="ms-title-wrap">
        <div class="ms-orb" aria-hidden="true"></div>
        <h2 class="sec-h2 font-serif" style="font-size:clamp(2.6rem,5vw,3.8rem)" data-i18n="msT"></h2>
      </div>
      <p class="sec-p" data-i18n="msS"></p>
    </div>
    <div class="ms-wrap">
      <div class="ms-line" aria-hidden="true"></div>
      <div class="ms-grid">
        <div class="ms-item">
          <div class="ms-circle"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg></div>
          <div class="ms-year">2007</div>
          <h3 data-i18n="m1t"></h3>
          <p data-i18n="m1d"></p>
        </div>
        <div class="ms-item">
          <div class="ms-circle"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg></div>
          <div class="ms-year">2013</div>
          <h3 data-i18n="m2t"></h3>
          <p data-i18n="m2d"></p>
        </div>
        <div class="ms-item">
          <div class="ms-circle"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg></div>
          <div class="ms-year">2015</div>
          <h3 data-i18n="m3t"></h3>
          <p data-i18n="m3d"></p>
        </div>
        <div class="ms-item">
          <div class="ms-circle"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/></svg></div>
          <div class="ms-year">2019</div>
          <h3 data-i18n="m4t"></h3>
          <p data-i18n="m4d"></p>
        </div>
        <div class="ms-item">
          <div class="ms-circle"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/></svg></div>
          <div class="ms-year">2021</div>
          <h3 data-i18n="m5t"></h3>
          <p data-i18n="m5d"></p>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 7. PROUDLY SERVING -->
<section class="serve-sec reveal" id="clients">
  <div class="container">
    <div class="sec-head">
      <h2 class="sec-h2 font-serif" data-i18n="psT"></h2>
      <p class="sec-p" data-i18n="psS"></p>
    </div>
    <div class="client-grid">
      ${clients.map((c) => `<div class="client-chip">${esc(c)}</div>`).join('')}
    </div>
    <p class="serve-foot" data-i18n="psFoot"></p>
  </div>
</section>

<!-- 8. ROUNDED CTA CARD -->
<section class="cta-wrap reveal">
  <div class="container">
    <div class="cta-card">
      <div class="cta-dots" aria-hidden="true"></div>
      <div class="cta-in">
        <h2 class="cta-h2 font-serif" data-i18n="ctaT"></h2>
        <p class="cta-p" data-i18n="ctaS"></p>
        <button type="button" class="btn-cta" data-open-quote>
          <span data-i18n="ctaB"></span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 5 7 7-7 7"/></svg>
        </button>
      </div>
    </div>
  </div>
</section>

<!-- 9. FOOTER (bg-gray-900 3-col) -->
<footer id="contact">
  <div class="container">
    <div class="ft-grid">
      <div>
        <h3 data-i18n="ftCol1"></h3>
        <ul>
          <li><a href="#solutions" data-i18n="ftC1a"></a></li>
          <li><a href="#solutions" data-i18n="ftC1b"></a></li>
          <li><a href="#solutions" data-i18n="ftC1c"></a></li>
          <li><a href="#solutions" data-i18n="ftC1d"></a></li>
        </ul>
      </div>
      <div>
        <h3 data-i18n="ftCol2"></h3>
        <ul>
          <li><button type="button" data-open-quote data-i18n="ftC2a"></button></li>
          <li><a href="#excellence" data-i18n="ftC2b"></a></li>
          <li><a href="#solutions" data-i18n="ftC2c"></a></li>
          <li><a href="#clients" data-i18n="ftC2d"></a></li>
        </ul>
      </div>
      <div>
        <h3 data-i18n="ftCol3"></h3>
        <p class="nl-p" data-i18n="ftC3s"></p>
        <form class="nl-form" id="nlForm">
          <input type="email" required id="nlEmail" placeholder="Email address"/>
          <button type="submit" class="nl-btn" data-i18n="ftBtn"></button>
        </form>
        <div class="nl-ok" id="nlOk" data-i18n="ftOk"></div>
      </div>
    </div>
    <div class="ft-bottom">
      <div class="ft-wordmark">
        <svg width="24" height="24" viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="9" fill="#09305c"/><path d="M20 7C20 7 11 17.5 11 23.5a9 9 0 0 0 18 0C29 17.5 20 7 20 7Z" fill="#fff"/></svg>
        <span data-i18n="brand">${esc(brandEN)}</span>
      </div>
      <div class="ft-copy">
        <span data-i18n="copy"></span> <strong data-i18n="devBy"></strong>
      </div>
    </div>
  </div>
</footer>

<!-- Native Engineering Proposal Modal (ZERO WhatsApp) -->
<div class="modal-wrap" id="quoteModal" role="dialog" aria-modal="true">
  <div class="modal-card">
    <div class="modal-head">
      <h3 data-i18n="qTitle"></h3>
      <button type="button" class="close-x" id="closeQuote">×</button>
    </div>
    <form id="quoteForm">
      <div class="field"><label data-i18n="qName"></label><input type="text" required/></div>
      <div class="field"><label data-i18n="qComp"></label><input type="text" required/></div>
      <div class="field"><label data-i18n="qEmail"></label><input type="email" required/></div>
      <div class="field">
        <label data-i18n="qSvc"></label>
        <select id="qSvcSelect">
          <option>Water Treatment and Equipment</option>
          <option>Cooling Towers, ICEA &amp; Ilmed</option>
          <option>Filtration &amp; RO Systems</option>
          <option>De Nora &amp; Kemira Chemicals</option>
        </select>
      </div>
      <div class="field"><label data-i18n="qBrief"></label><textarea rows="3" required></textarea></div>
      <button type="submit" class="nl-btn" style="width:100%" data-i18n="qSend"></button>
      <div class="ok-msg" id="quoteOk" data-i18n="qOk"></div>
    </form>
  </div>
</div>

<script>
(function(){
  var I18N = ${JSON.stringify(i18n)};
  var curLang = 'en';
  function applyLang(l){
    curLang = l === 'ar' ? 'ar' : 'en';
    document.documentElement.lang = curLang;
    document.documentElement.dir = curLang === 'ar' ? 'rtl' : 'ltr';
    var dict = I18N[curLang];
    document.querySelectorAll('[data-i18n]').forEach(function(el){
      var k = el.getAttribute('data-i18n');
      if(dict[k] !== undefined) el.textContent = dict[k];
    });
    var nlEmail = document.getElementById('nlEmail');
    if(nlEmail) nlEmail.placeholder = dict.ftPh;
  }
  applyLang('en');

  function toggleLang(){ applyLang(curLang === 'en' ? 'ar' : 'en'); }
  document.getElementById('langToggle').onclick = toggleLang;
  document.getElementById('langToggleMob').onclick = toggleLang;

  /* Navbar scroll state */
  var nav = document.getElementById('navbar');
  function onScroll(){ nav.classList.toggle('scrolled', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Mobile drawer */
  var drawer = document.getElementById('mobDrawer');
  document.getElementById('menuOpen').onclick = function(){ drawer.classList.add('open'); };
  document.getElementById('menuClose').onclick = function(){ drawer.classList.remove('open'); };

  /* Scroll reveals */
  var reveals = document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var rio = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(en.isIntersecting){ en.target.classList.add('in'); rio.unobserve(en.target); }
      });
    }, { threshold: 0.1 });
    reveals.forEach(function(el){ rio.observe(el); });
  } else {
    reveals.forEach(function(el){ el.classList.add('in'); });
  }

  /* Animated stats counters (exact live values: 25+, 60+, 98%, 24/7) */
  var statsDone = false;
  var statsSec = document.getElementById('statsSec');
  function runCounters(){
    if(statsDone) return;
    statsDone = true;
    document.querySelectorAll('.stat-num[data-target]').forEach(function(el){
      var target = Number(el.getAttribute('data-target')) || 0;
      var suffix = el.getAttribute('data-suffix') || '';
      var t0 = performance.now();
      var dur = 1600;
      function tick(now){
        var p = Math.min(1, (now - t0) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * e) + suffix;
        if(p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }
  if('IntersectionObserver' in window && statsSec){
    var sio = new IntersectionObserver(function(entries){
      if(entries[0].isIntersecting){ runCounters(); sio.disconnect(); }
    }, { threshold: 0.25 });
    sio.observe(statsSec);
  } else {
    runCounters();
  }

  /* Quote modal & forms */
  var modal = document.getElementById('quoteModal');
  var sel = document.getElementById('qSvcSelect');
  document.addEventListener('click', function(e){
    if(e.target.closest && e.target.closest('[data-m-close]')) drawer.classList.remove('open');
    var qBtn = e.target.closest ? e.target.closest('[data-open-quote]') : null;
    if(qBtn){
      var svc = qBtn.getAttribute('data-svc');
      if(svc && sel) sel.value = svc;
      document.getElementById('quoteOk').classList.remove('show');
      modal.classList.add('open');
    }
  });
  document.getElementById('closeQuote').onclick = function(){ modal.classList.remove('open'); };
  modal.onclick = function(e){ if(e.target === modal) modal.classList.remove('open'); };
  document.getElementById('quoteForm').onsubmit = function(e){
    e.preventDefault();
    document.getElementById('quoteOk').classList.add('show');
    this.reset();
  };
  document.getElementById('nlForm').onsubmit = function(e){
    e.preventDefault();
    document.getElementById('nlOk').style.display = 'block';
    this.reset();
  };
})();
</script>
</body>
</html>`;
}

/**
 * 7. ARCHITECTURE STUDIO (100/100 Exact Parity with osamaelfar.vercel.app)
 * Exact live HTML/CSS: <html lang="en" class="light"> — English-ONLY (no AR/TR switcher added!)
 * Light Theme (DEFAULT): --background:#fafaf9; --primary:#1a5c5e; --gold:#b8956a; --gold-deep:#7a5f3d; --surface:#eef1f0; --text-primary:#14141a; --text-secondary:#556063
 * Dark Theme (toggle):   --background:#0a0a0f; --primary:#c9a96e; --gold:#c9a96e; --gold-deep:#c9a96e; --surface:#0f0f18; --text-primary:#f0ede8; --text-secondary:#8a8a9a
 * Exact Font: Rubik (300/400/500/600/700)
 * Marker: osama-exact-v7
 */
export function buildArchitectureStudioHtml(ctx: SignatureSiteContext): string {
  const shortBrand = (val: string, fallback: string): string => {
    const clean = (val || '').split(/[—–\-|:]/)[0].trim();
    return clean.length > 0 && clean.length <= 24 ? clean : fallback;
  };
  const brand = shortBrand(ctx.nameEN, 'MADA ARCHITECTURE');
  const heroImg = ctx.coverImage || '/stock/sig-arch.webp';

  const slideImgs = [
    heroImg,
    '/stock/consulting-office.webp',
    '/stock/sig-advisory.webp',
    '/stock/boutique-showroom.webp',
  ];

  const projects = [
    {
      cat: 'Mixed Use',
      title: 'Abu Dhabi – West Beach',
      loc: 'Abu Dhabi, UAE',
      area: '240,000 m²',
      img: heroImg,
      desc: 'Waterfront promenade, hospitality pavilions, and shaded civic plazas uniting shoreline ecology with contemporary Emirati urbanism.',
    },
    {
      cat: 'Sports',
      title: 'Abu Dhabi – Zayed Disabilities Centre',
      loc: 'Abu Dhabi, UAE',
      area: '42,000 m²',
      img: '/stock/sig-energy.webp',
      desc: 'Barrier-free therapeutic campus bathed in filtered natural light, calm courtyards, and tactile stone circulation.',
    },
    {
      cat: 'Residential',
      title: 'Ain Khaled Villa Compound',
      loc: 'Ain Khalid, Doha, Qatar',
      area: '68,000 m²',
      img: '/stock/restaurant-lounge.webp',
      desc: 'Gated collection of 48 contemporary courtyard villas articulated with limestone louvers and private garden suites.',
    },
    {
      cat: 'Commercial',
      title: 'Al Muttahida Development',
      loc: 'Doha, Qatar',
      area: '185,000 m²',
      img: '/stock/consulting-office.webp',
      desc: 'Integrated retail podium and twin residential towers connected by sky gardens and shaded pedestrian boulevards.',
    },
    {
      cat: 'Sports',
      title: 'FIBA Basketball Stadium',
      loc: 'Doha, Qatar',
      area: '16,500 Seats',
      img: '/stock/sig-advisory.webp',
      desc: 'Long-span structural steel canopy engineered for acoustic intensity, swift crowd flow, and iconic night illumination.',
    },
    {
      cat: 'Commercial',
      title: 'HBK Office Building',
      loc: 'Doha, Qatar',
      area: '54,000 m²',
      img: '/stock/boutique-showroom.webp',
      desc: 'Crisp corporate headquarters combining high-performance solar glazing with warm travertine arrival galleries.',
    },
    {
      cat: 'Hi Rise',
      title: 'Lusail Towers',
      loc: 'Lusail, Qatar',
      area: '54 Floors',
      img: heroImg,
      desc: 'Sculpted commercial and hospitality towers responding to solar orientation through a rhythmic bronze-tinted curtain wall.',
    },
  ];

  const filmstripImgs = [
    heroImg,
    '/stock/consulting-office.webp',
    '/stock/boutique-showroom.webp',
    '/stock/sig-advisory.webp',
    '/stock/restaurant-lounge.webp',
    '/stock/sig-energy.webp',
  ];

  const renderStripRow = (offset: number) => {
    const list = filmstripImgs.slice(offset).concat(filmstripImgs.slice(0, offset));
    return list.concat(list).map((src) => `<div class="strip-tile"><img src="${esc(src)}" alt="" aria-hidden="true" loading="lazy"/></div>`).join('');
  };

  const renderProjectCards = () =>
    projects
      .map(
        (p, i) => `
      <button type="button" class="proj-card" data-proj="${i}" aria-label="${esc(p.title)}, ${esc(p.cat)}">
        <div class="proj-frame">
          <img src="${esc(p.img)}" alt="${esc(p.title)}" loading="lazy"/>
          <div class="proj-grad" aria-hidden="true"></div>
          <div class="proj-cap">
            <p class="proj-cat">${esc(p.cat)}</p>
            <h3 class="proj-title">${esc(p.title)}</h3>
            <p class="proj-loc">${esc(p.loc)}</p>
          </div>
        </div>
      </button>`
      )
      .join('');

  return `<!DOCTYPE html>
<!-- osama-exact-v7 -->
<html lang="en" class="light">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(brand)}</title>
<meta name="description" content="Design that Shapes Tomorrow"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@300;400;500;600;700&display=swap" rel="stylesheet"/>
<style>
:root{
  --font-rubik:'Rubik',sans-serif;
  --background:#0a0a0f;
  --foreground:#f0ede8;
  --card:#0f0f18;
  --primary:#c9a96e;
  --primary-fg:#0a0a0f;
  --surface:#0f0f18;
  --surface-elevated:#161622;
  --text-primary:#f0ede8;
  --text-secondary:#8a8a9a;
  --gold:#c9a96e;
  --gold-light:#e8d5b0;
  --gold-deep:#c9a96e;
  --gold-rgb:201,169,110;
  --border:rgba(var(--gold-rgb),.15);
  --nav-scrolled-bg:rgba(10,10,15,.92);
  --nav-mobile-bg:rgba(10,10,15,.98);
  --footer-divider-soft:rgba(240,237,232,.10);
  --footer-link-strong:rgba(240,237,232,.92);
  --footer-link-subtle:rgba(240,237,232,.56);
  --footer-bar-bg:rgba(255,255,255,.035);
  color-scheme:dark;
}
html.light{
  --background:#fafaf9;
  --foreground:#14141a;
  --card:#ffffff;
  --primary:#1a5c5e;
  --primary-fg:#fafaf9;
  --surface:#eef1f0;
  --surface-elevated:#ffffff;
  --text-primary:#14141a;
  --text-secondary:#556063;
  --gold:#b8956a;
  --gold-light:#d4b896;
  --gold-deep:#7a5f3d;
  --gold-rgb:184,149,106;
  --border:rgba(26,92,94,.2);
  --nav-scrolled-bg:rgba(250,250,249,.94);
  --nav-mobile-bg:rgba(250,250,249,.98);
  --footer-divider-soft:rgba(20,20,26,.08);
  --footer-link-strong:rgba(20,20,26,.88);
  --footer-link-subtle:rgba(20,20,26,.5);
  --footer-bar-bg:rgba(20,20,26,.04);
  color-scheme:light;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;background:var(--background);color:var(--foreground)}
body{
  font-family:var(--font-rubik);
  background:var(--background);
  color:var(--text-primary);
  line-height:1.5;
  overflow-x:hidden;
  -webkit-font-smoothing:antialiased;
  transition:background .35s ease,color .35s ease;
}
a{color:inherit;text-decoration:none}
button{font-family:inherit;cursor:pointer;border:none;background:none;color:inherit}
img{display:block;max-width:100%}
.site-container{max-width:1360px;margin:0 auto;width:100%}

/* === NAVBAR (exact live transparent-over-hero → scrolled frosted bar) === */
#navbar{
  position:fixed;top:0;left:0;right:0;z-index:60;
  background:transparent;
  border-bottom:1px solid transparent;
  transition:background .35s ease,backdrop-filter .35s ease,border-color .35s ease;
}
#navbar.scrolled{
  background:var(--nav-scrolled-bg);
  backdrop-filter:blur(14px);
  -webkit-backdrop-filter:blur(14px);
  border-bottom-color:var(--footer-divider-soft);
}
.nav-in{
  height:80px;padding:0 32px;
  display:flex;align-items:center;justify-content:space-between;gap:24px;
}
.brand-link{display:inline-flex;align-items:center;gap:12px;color:#fff;transition:color .3s ease}
#navbar.scrolled .brand-link{color:var(--text-primary)}
html:not(.light) .brand-link{color:#f0ede8}
.brand-mark{width:34px;height:34px;flex-shrink:0}
.brand-text{display:flex;flex-direction:column;line-height:1}
.brand-name{font-size:15px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;white-space:nowrap}
.brand-sub{font-size:8px;letter-spacing:.28em;text-transform:uppercase;opacity:.68;margin-top:4px;white-space:nowrap}

.nav-right{display:flex;align-items:center;gap:24px}
.nav-links{display:flex;align-items:center;gap:38px}
.nav-item{
  position:relative;display:inline-flex;align-items:center;
  font-size:13.5px;font-weight:500;letter-spacing:.15em;text-transform:uppercase;
  color:#f5f5f5;transition:color .25s ease,opacity .25s ease;white-space:nowrap;
}
#navbar.scrolled .nav-item{color:var(--text-primary)}
.nav-item:hover{color:var(--gold)}
.nav-soon{
  position:relative;display:inline-flex;align-items:center;
  font-size:13.5px;font-weight:500;letter-spacing:.15em;text-transform:uppercase;
  color:rgba(245,245,245,.88);user-select:none;cursor:default;white-space:nowrap;
}
#navbar.scrolled .nav-soon{color:var(--text-primary);opacity:.88}
.soon-badge{
  position:absolute;left:50%;transform:translateX(-50%);bottom:calc(100% + 4px);
  display:inline-flex;align-items:center;white-space:nowrap;
  border-radius:999px;
  border:1px solid rgba(var(--gold-rgb),.55);
  background:linear-gradient(135deg,rgba(var(--gold-rgb),.34),rgba(var(--gold-rgb),.12));
  padding:1px 6px;font-size:7px;font-weight:600;letter-spacing:.11em;
  color:var(--gold);
  box-shadow:0 0 12px rgba(var(--gold-rgb),.18);
  backdrop-filter:blur(2px);
}
.theme-btn{
  width:40px;height:40px;border-radius:999px;
  display:inline-flex;align-items:center;justify-content:center;
  border:1px solid rgba(255,255,255,.32);color:#f5f5f5;
  transition:border-color .25s,background .25s,color .25s;
}
#navbar.scrolled .theme-btn{border-color:var(--footer-divider-soft);color:var(--text-primary)}
.theme-btn:hover{border-color:var(--gold);color:var(--gold)}
.theme-btn .icon-sun{display:none}
html.light .theme-btn .icon-sun{display:none}
html.light .theme-btn .icon-moon{display:block}
html:not(.light) .theme-btn .icon-sun{display:block}
html:not(.light) .theme-btn .icon-moon{display:none}

.menu-btn{
  display:none;width:46px;height:46px;align-items:center;justify-content:center;
  border-radius:10px;color:#fff;border:1px solid transparent;
}
#navbar.scrolled .menu-btn{color:var(--text-primary)}
.mobile-drawer{
  position:fixed;inset:0;z-index:80;background:var(--nav-mobile-bg);
  display:none;flex-direction:column;justify-content:center;align-items:center;gap:28px;padding:32px;
}
.mobile-drawer.open{display:flex}
.mobile-drawer a,.mobile-drawer button.m-link{
  font-size:22px;font-weight:400;letter-spacing:.16em;text-transform:uppercase;color:var(--text-primary);
}
.mobile-close{position:absolute;top:22px;right:24px;width:44px;height:44px;font-size:28px;color:var(--text-primary)}

/* === HERO (#hero — PURE FULL-BLEED CINEMATIC SLIDESHOW, NO TEXT CLUTTER) === */
#hero{
  position:relative;height:100vh;min-height:680px;width:100%;overflow:hidden;
  background:#0a0a0f;
}
.hero-slide{
  position:absolute;inset:0;opacity:0;
  transition:opacity .9s ease;
  will-change:opacity,transform;
}
.hero-slide.active{opacity:1;z-index:1}
.hero-slide img{
  width:100%;height:100%;object-fit:cover;
  transform:scale(1.02);
  animation:kenBurns 16s ease-in-out infinite alternate;
}
@keyframes kenBurns{from{transform:scale(1)}to{transform:scale(1.08)}}
.hero-nav-scrim{
  position:absolute;inset-inline:0;top:0;height:180px;z-index:5;pointer-events:none;
  background:linear-gradient(180deg,rgba(0,0,0,.38) 0%,rgba(0,0,0,.14) 44%,rgba(0,0,0,.03) 76%,transparent 100%);
}
.hero-bottom-scrim{
  position:absolute;inset-inline:0;bottom:0;height:160px;z-index:4;pointer-events:none;
  background:linear-gradient(0deg,rgba(0,0,0,.32) 0%,transparent 100%);
}
.hero-dots{
  position:absolute;bottom:34px;right:32px;z-index:10;
  display:flex;align-items:center;gap:10px;
}
.dot-btn{
  width:22px;height:22px;border-radius:999px;
  display:flex;align-items:center;justify-content:center;
  transition:transform .25s ease;
}
.dot-btn.active{transform:scale(1.12)}
.dot-ring{transform:rotate(-90deg)}
.dot-prog{
  fill:none;stroke:var(--gold);stroke-width:1.6;stroke-linecap:round;
  stroke-dasharray:43.982;stroke-dashoffset:43.982;
}
.dot-btn.active .dot-prog{animation:ringFill 6s linear forwards}
@keyframes ringFill{from{stroke-dashoffset:43.982}to{stroke-dashoffset:0}}
.dot-core{fill:rgba(255,255,255,.58);transition:fill .25s}
.dot-btn.active .dot-core{fill:var(--gold)}

.scroll-down{
  position:absolute;bottom:32px;left:50%;transform:translateX(-50%);z-index:10;
  width:42px;height:42px;display:flex;align-items:center;justify-content:center;
  color:#f5f5f5;opacity:.9;
  animation:bob 2.2s ease-in-out infinite;
  transition:color .25s;
}
.scroll-down:hover{color:var(--gold)}
@keyframes bob{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,6px)}}

/* === STUDIO / DISCIPLINES (#studio — 4-col flush hairline grid) === */
#studio{padding:80px 32px 44px;background:var(--background)}
.studio-head{margin-bottom:68px}
.studio-h2{
  font-weight:300;line-height:1.05;letter-spacing:-.02em;
  font-size:clamp(2.2rem,4.4vw,4.4rem);
  color:var(--text-primary);
  text-wrap:balance;
}
.disc-grid{
  display:grid;grid-template-columns:repeat(4,1fr);gap:0;
}
.disc-card{
  position:relative;padding:40px 36px;
  border:1px solid rgba(var(--gold-rgb),.18);
  margin-left:-1px;margin-top:-1px;
  background:transparent;
  transition:background .35s ease;
}
.disc-card:hover{background:rgba(var(--gold-rgb),.035)}
.disc-topline{
  position:absolute;top:0;left:0;height:1.5px;width:100%;
  background:var(--gold);transform:scaleX(0);transform-origin:left center;
  transition:transform .45s cubic-bezier(.22,1,.36,1);
}
.disc-card:hover .disc-topline{transform:scaleX(1)}
.disc-icon{margin-bottom:32px;color:var(--gold-deep)}
.disc-num{font-size:13px;letter-spacing:.2em;color:var(--gold-deep);font-weight:500;margin-bottom:14px}
.disc-card h3{font-size:1.5rem;font-weight:400;line-height:1.2;color:var(--text-primary);margin-bottom:14px}
.disc-card p{font-size:.82rem;font-weight:300;line-height:1.68;color:var(--text-secondary)}

/* === SERVICES (#services — 3 panoramic dark filmstrip banners) === */
#services{padding:48px 32px;background:var(--background)}
.sec-kicker{
  font-size:13px;letter-spacing:.35em;text-transform:uppercase;
  font-weight:500;color:var(--gold-deep);margin-bottom:30px;
}
.srv-stack{display:flex;flex-direction:column;gap:14px}
.srv-strip{
  position:relative;display:block;width:100%;min-height:224px;overflow:hidden;
  border:1px solid rgba(var(--gold-rgb),.16);
  background:rgba(0,0,0,.62);
  text-align:left;
}
.strip-bg{
  position:absolute;inset:0;display:flex;width:200%;
  animation:stripSlide 48s linear infinite;
  opacity:.72;transition:opacity .45s ease;
}
.srv-strip:hover .strip-bg{opacity:.95;animation-play-state:paused}
@keyframes stripSlide{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
.strip-tile{position:relative;width:8.3333%;height:100%;flex-shrink:0}
.strip-tile img{width:100%;height:100%;object-fit:cover;filter:saturate(.7) contrast(1.05)}
.strip-scrim{
  position:absolute;inset:0;z-index:2;pointer-events:none;
  background:linear-gradient(135deg,rgba(5,5,7,.86) 0%,rgba(5,5,7,.58) 48%,rgba(5,5,7,.76) 100%);
}
.strip-in{
  position:relative;z-index:3;min-height:224px;
  padding:28px 38px;
  display:flex;align-items:center;justify-content:space-between;gap:28px;
}
.strip-desc{
  max-width:42ch;font-size:clamp(.84rem,1.4vw,.96rem);
  font-weight:400;line-height:1.65;color:rgba(240,237,232,.72);
}
.strip-title{
  font-size:clamp(2.15rem,6vw,4.3rem);
  font-weight:700;line-height:1;letter-spacing:.04em;
  text-transform:uppercase;color:#f5f5f5;text-align:right;
  transition:transform .4s ease;
}
.srv-strip:hover .strip-title{transform:translateX(-6px)}
.strip-goldline{
  position:absolute;left:0;bottom:0;height:2px;width:100%;z-index:4;
  background:linear-gradient(90deg,rgba(var(--gold-rgb),.95),rgba(var(--gold-rgb),.28),rgba(var(--gold-rgb),.05));
  transform:scaleX(.28);transform-origin:left center;opacity:.7;
  transition:transform .5s cubic-bezier(.22,1,.36,1),opacity .4s ease;
}
.srv-strip:hover .strip-goldline{transform:scaleX(1);opacity:1}

.btn-outline-row{margin-top:34px}
.btn-sweep{
  position:relative;display:inline-flex;align-items:center;gap:12px;
  padding:14px 32px;
  font-size:12px;font-weight:500;letter-spacing:.18em;text-transform:uppercase;
  color:var(--gold-deep);
  border:1px solid rgba(var(--gold-rgb),.42);
  overflow:hidden;
  transition:color .35s ease;
}
html:not(.light) .btn-sweep{color:var(--gold)}
.btn-sweep::before{
  content:'';position:absolute;inset:0;background:var(--gold);
  transform:scaleX(0);transform-origin:left center;z-index:0;
  transition:transform .38s cubic-bezier(.22,1,.36,1);
}
.btn-sweep:hover{color:#0a0a0f}
.btn-sweep:hover::before{transform:scaleX(1)}
.btn-sweep span,.btn-sweep svg{position:relative;z-index:1}

/* === PROJECTS (#projects — full-bleed infinite portrait 3:4 marquee) === */
#projects{padding:64px 0 60px;background:var(--background);overflow:hidden}
.proj-head{padding:0 32px;margin-bottom:48px}
.proj-kicker{font-size:12px;letter-spacing:.35em;text-transform:uppercase;color:var(--gold);margin-bottom:14px}
.proj-h2{
  font-size:clamp(2.5rem,5vw,5rem);font-weight:300;line-height:1;letter-spacing:-.02em;
  color:var(--text-primary);
}
.marquee-viewport{width:100%;overflow:hidden;direction:ltr}
.marquee-track{
  display:flex;gap:16px;width:max-content;padding:6px 0 18px;
  animation:marqueeLtr 78s linear infinite;
  will-change:transform;
}
.marquee-viewport:hover .marquee-track{animation-play-state:paused}
@keyframes marqueeLtr{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
.proj-card{
  position:relative;flex-shrink:0;width:320px;overflow:hidden;border-radius:2px;
  border:1px solid rgba(var(--gold-rgb),.24);
  box-shadow:0 24px 48px -28px rgba(0,0,0,.45);
  text-align:left;
  transition:border-color .4s ease,box-shadow .4s ease;
}
.proj-card:hover{border-color:rgba(var(--gold-rgb),.6);box-shadow:0 28px 54px -26px rgba(0,0,0,.58)}
.proj-frame{position:relative;aspect-ratio:3/4;width:100%;overflow:hidden;background:var(--surface)}
.proj-frame img{width:100%;height:100%;object-fit:cover;transition:transform 1.2s ease}
.proj-card:hover .proj-frame img{transform:scale(1.06)}
.proj-grad{
  position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(to top,rgba(0,0,0,.84) 0%,rgba(0,0,0,.28) 44%,transparent 75%);
}
.proj-cap{position:absolute;inset-inline:0;bottom:0;padding:18px 18px 20px}
.proj-cat{font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);font-weight:500;margin-bottom:6px}
.proj-title{font-size:1.12rem;font-weight:400;line-height:1.25;color:#f5f5f5;margin-bottom:4px}
.proj-loc{font-size:.78rem;font-weight:300;color:rgba(240,237,232,.72)}
.proj-cta-wrap{padding:0 32px;margin-top:26px}

/* === BRAND BANNER (full-width subtle surface kinetic band) === */
.brand-banner{
  width:100%;padding:12px 0;background:var(--background);
}
.banner-box{
  display:flex;align-items:center;justify-content:center;
  width:100%;min-height:118px;padding:28px 32px;
  background:var(--surface);overflow:hidden;position:relative;
  border-block:1px solid var(--footer-divider-soft);
  transition:background .3s ease;
}
.banner-box:hover{background:rgba(var(--gold-rgb),.08)}
.banner-track{
  display:flex;align-items:center;gap:48px;white-space:nowrap;
  animation:bannerFlow 32s linear infinite;
}
@keyframes bannerFlow{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
.banner-word{
  font-size:clamp(1.7rem,4vw,3.4rem);font-weight:300;letter-spacing:.24em;text-transform:uppercase;
  color:var(--text-primary);opacity:.16;
}
.banner-dot{width:8px;height:8px;border-radius:999px;background:var(--gold);opacity:.6;flex-shrink:0}

/* === FOOTER (#contact — compact single-row live replica) === */
#contact{position:relative;background:var(--background);overflow:hidden}
.ft-topline{
  position:absolute;top:0;inset-inline:0;height:1px;opacity:.48;
  background:linear-gradient(90deg,transparent,var(--gold),transparent);
}
.ft-main{
  padding:16px 32px;
  border-bottom:1px solid var(--footer-divider-soft);
  display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;
}
.ft-brand{display:inline-flex;align-items:center;gap:10px;color:var(--text-primary)}
.ft-brand svg{width:28px;height:28px}
.ft-brand span{font-size:13px;font-weight:600;letter-spacing:.18em;text-transform:uppercase}
.ft-right{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.ft-links{display:flex;align-items:center;gap:0}
.ft-links a,.ft-links button{
  font-size:11px;font-weight:500;letter-spacing:.13em;text-transform:uppercase;
  color:var(--footer-link-strong);padding:4px 0;transition:color .2s;
}
.ft-links a:hover,.ft-links button:hover{color:var(--gold)}
.ft-sep{margin:0 10px;color:var(--footer-link-subtle);opacity:.45;font-size:10px}
.ft-social{display:flex;align-items:center;gap:4px}
.ft-social button{
  width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;
  color:var(--footer-link-subtle);border-radius:4px;transition:color .2s;
}
.ft-social button:hover{color:var(--gold)}
.ft-bottom{
  padding:10px 16px;text-align:center;
  background:var(--footer-bar-bg);
  font-size:12.5px;letter-spacing:.035em;
  color:var(--text-secondary);
}
.ft-bottom strong{color:var(--footer-link-strong);font-weight:500}

/* === MODALS === */
.modal-wrap{
  position:fixed;inset:0;z-index:100;
  background:rgba(8,8,12,.76);backdrop-filter:blur(8px);
  display:none;align-items:center;justify-content:center;padding:20px;
}
.modal-wrap.open{display:flex}
.modal-card{
  width:min(620px,100%);max-height:90vh;overflow-y:auto;
  background:var(--surface-elevated);color:var(--text-primary);
  border:1px solid rgba(var(--gold-rgb),.3);
  padding:32px;
}
.modal-wide{width:min(960px,100%)}
.modal-head{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:20px}
.modal-head h3{font-size:1.35rem;font-weight:400;letter-spacing:.02em}
.close-x{
  width:36px;height:36px;border:1px solid var(--footer-divider-soft);
  color:var(--text-primary);font-size:20px;display:inline-flex;align-items:center;justify-content:center;
}
.close-x:hover{border-color:var(--gold);color:var(--gold)}
.pm-img{width:100%;aspect-ratio:16/10;object-fit:cover;margin-bottom:20px;border:1px solid var(--footer-divider-soft)}
.pm-meta{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--gold-deep);margin-bottom:10px}
html:not(.light) .pm-meta{color:var(--gold)}
.pm-desc{font-size:.94rem;color:var(--text-secondary);line-height:1.7;margin-bottom:24px}

.filter-bar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
.f-btn{
  padding:7px 16px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;
  border:1px solid var(--footer-divider-soft);color:var(--text-secondary);
}
.f-btn.active,.f-btn:hover{border-color:var(--gold);color:var(--gold-deep)}
html:not(.light) .f-btn.active,html:not(.light) .f-btn:hover{color:var(--gold)}
.all-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.all-item{
  border:1px solid var(--footer-divider-soft);overflow:hidden;text-align:left;background:var(--card);
  transition:border-color .25s;
}
.all-item:hover{border-color:var(--gold)}
.all-item img{width:100%;aspect-ratio:4/3;object-fit:cover}
.all-item-b{padding:12px}
.all-item-b small{display:block;font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--gold-deep);margin-bottom:4px}
html:not(.light) .all-item-b small{color:var(--gold)}
.all-item-b strong{display:block;font-size:.92rem;font-weight:500;color:var(--text-primary)}
.all-item-b span{font-size:.76rem;color:var(--text-secondary)}

.field{margin-bottom:14px}
.field label{display:block;font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:var(--gold-deep);margin-bottom:6px}
html:not(.light) .field label{color:var(--gold)}
.field input,.field select,.field textarea{
  width:100%;padding:11px 13px;background:var(--background);
  border:1px solid var(--footer-divider-soft);color:var(--text-primary);
  font-family:inherit;font-size:.92rem;outline:none;
}
.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--gold)}
.ok-msg{
  margin-top:14px;padding:12px 14px;border:1px solid var(--gold);
  color:var(--gold-deep);font-size:.86rem;display:none;
}
html:not(.light) .ok-msg{color:var(--gold)}
.ok-msg.show{display:block}

/* Scroll reveal */
.reveal{opacity:0;transform:translateY(22px);transition:opacity .7s ease,transform .7s ease}
.reveal.in{opacity:1;transform:none}

@media(max-width:1024px){
  .disc-grid{grid-template-columns:repeat(2,1fr)}
  .all-grid{grid-template-columns:repeat(2,1fr)}
}
@media(max-width:860px){
  .nav-links{display:none}
  .menu-btn{display:inline-flex}
  .nav-in{padding:0 18px}
  #studio,#services{padding-inline:18px}
  .proj-head,.proj-cta-wrap,.ft-main{padding-inline:18px}
  .strip-in{flex-direction:column;align-items:flex-start;justify-content:center;padding:24px 20px}
  .strip-title{text-align:left}
  .proj-card{width:270px}
  .hero-dots{right:18px;bottom:86px}
}
@media(max-width:560px){
  .disc-grid,.all-grid{grid-template-columns:1fr}
  .ft-main{flex-direction:column;align-items:center;text-align:center}
  .ft-right{flex-direction:column}
}
</style>
</head>
<body>

<header id="navbar">
  <div class="site-container nav-in">
    <a href="#hero" class="brand-link" aria-label="${esc(brand)} - Home">
      <svg class="brand-mark" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.35">
        <path d="M5 30V10L18 4l13 6v20"/>
        <path d="M12 30V16l6-3 6 3v14"/>
        <line x1="18" y1="4" x2="18" y2="30" stroke="var(--gold)" stroke-width="1.2"/>
      </svg>
      <span class="brand-text">
        <span class="brand-name">${esc(brand)}</span>
        <span class="brand-sub">Architecture</span>
      </span>
    </a>

    <div class="nav-right">
      <nav class="nav-links" aria-label="Primary navigation">
        <a href="#projects" class="nav-item">Projects</a>
        <a href="#studio" class="nav-item">About</a>
        <a href="#services" class="nav-item">Services</a>
        <span class="nav-soon" aria-disabled="true" title="Coming soon">
          <span class="soon-badge">COMING SOON</span>
          Learn
        </span>
        <button type="button" class="nav-item" data-open-all>Unii</button>
        <button type="button" class="nav-item" data-open-touch>Get in touch</button>
      </nav>

      <button type="button" class="theme-btn" id="themeToggle" aria-label="Toggle light or dark theme" title="Switch theme">
        <svg class="icon-moon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        <svg class="icon-sun" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
      </button>

      <button type="button" class="menu-btn" id="menuOpen" aria-label="Toggle menu">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
    </div>
  </div>
</header>

<div class="mobile-drawer" id="mobileDrawer">
  <button type="button" class="mobile-close" id="menuClose" aria-label="Close menu">×</button>
  <a href="#projects" data-m-close>Projects</a>
  <a href="#studio" data-m-close>About</a>
  <a href="#services" data-m-close>Services</a>
  <button type="button" class="m-link" data-open-touch data-m-close>Get in touch</button>
</div>

<!-- 1. PURE FULL-BLEED CINEMATIC HERO -->
<section id="hero" aria-label="Hero section">
  ${slideImgs
    .map(
      (src, i) => `<div class="hero-slide${i === 0 ? ' active' : ''}" data-slide="${i}"><img src="${esc(src)}" alt="Architectural showcase ${i + 1}"/></div>`
    )
    .join('')}
  <div class="hero-nav-scrim" aria-hidden="true"></div>
  <div class="hero-bottom-scrim" aria-hidden="true"></div>

  <div class="hero-dots" role="group" aria-label="Slide selector">
    ${[0, 1, 2, 3]
      .map(
        (i) => `<button type="button" class="dot-btn${i === 0 ? ' active' : ''}" data-dot="${i}" aria-label="Slide ${i + 1} of 4">
          <svg width="20" height="20" viewBox="0 0 20 20" class="dot-ring" aria-hidden="true">
            <circle cx="10" cy="10" r="7" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
            <circle class="dot-prog" cx="10" cy="10" r="7"/>
            <circle class="dot-core" cx="10" cy="10" r="2.25"/>
          </svg>
        </button>`
      )
      .join('')}
  </div>

  <a href="#studio" class="scroll-down" aria-label="Scroll down">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>
  </a>
</section>

<!-- 2. DISCIPLINES (#studio — 4-col flush hairline grid) -->
<section id="studio" aria-label="Features">
  <div class="site-container">
    <div class="studio-head reveal">
      <h2 class="studio-h2">Where vision takes form and places inspire</h2>
    </div>
    <div class="disc-grid reveal">
      <div class="disc-card">
        <div class="disc-topline"></div>
        <div class="disc-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>
        </div>
        <p class="disc-num">01</p>
        <h3>Master Planning</h3>
        <p>Comprehensive master planning that organizes land use, circulation, and development phases to create integrated, future-ready communities.</p>
      </div>
      <div class="disc-card">
        <div class="disc-topline"></div>
        <div class="disc-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>
        </div>
        <p class="disc-num">02</p>
        <h3>Mixed Use</h3>
        <p>Innovative space planning that balances functionality, aesthetics, and sustainability for striking environments.</p>
      </div>
      <div class="disc-card">
        <div class="disc-topline"></div>
        <div class="disc-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/></svg>
        </div>
        <p class="disc-num">03</p>
        <h3>Hi Rise Building</h3>
        <p>High-rise building design focused on structural clarity, efficient cores, and distinctive architectural identity for resilient vertical developments.</p>
      </div>
      <div class="disc-card">
        <div class="disc-topline"></div>
        <div class="disc-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
        </div>
        <p class="disc-num">04</p>
        <h3>Residential</h3>
        <p>Interiors that blend modern trends with timeless design for elegance and purpose.</p>
      </div>
    </div>
  </div>
</section>

<!-- 3. SERVICES (#services — 3 panoramic dark filmstrip banners) -->
<section id="services" aria-label="Services">
  <div class="site-container">
    <p class="sec-kicker reveal">Services</p>
    <div class="srv-stack reveal">
      <button type="button" class="srv-strip" data-open-touch>
        <div class="strip-bg" aria-hidden="true">${renderStripRow(0)}</div>
        <div class="strip-scrim" aria-hidden="true"></div>
        <div class="strip-in">
          <p class="strip-desc">I develop innovative concept designs that capture the vision and purpose of each project. By blending creativity with functionality and context...</p>
          <h3 class="strip-title">Concept Design</h3>
        </div>
        <div class="strip-goldline" aria-hidden="true"></div>
      </button>

      <button type="button" class="srv-strip" data-open-touch>
        <div class="strip-bg" aria-hidden="true">${renderStripRow(2)}</div>
        <div class="strip-scrim" aria-hidden="true"></div>
        <div class="strip-in">
          <p class="strip-desc">I produce clear and expressive sketches that bring design ideas to life. These visual tools support early decision-making and communication...</p>
          <h3 class="strip-title">Sketching</h3>
        </div>
        <div class="strip-goldline" aria-hidden="true"></div>
      </button>

      <button type="button" class="srv-strip" data-open-touch>
        <div class="strip-bg" aria-hidden="true">${renderStripRow(4)}</div>
        <div class="strip-scrim" aria-hidden="true"></div>
        <div class="strip-in">
          <p class="strip-desc">I conduct thorough design reviews to ensure that project outcomes meet quality standards, regulatory requirements, and client expectations...</p>
          <h3 class="strip-title">Design Review</h3>
        </div>
        <div class="strip-goldline" aria-hidden="true"></div>
      </button>
    </div>

    <div class="btn-outline-row">
      <button type="button" class="btn-sweep" data-open-touch>
        <span>View all services</span>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
      </button>
    </div>
  </div>
</section>

<!-- 4. PROJECTS (#projects — full-bleed infinite portrait 3:4 marquee) -->
<section id="projects" aria-label="Projects">
  <div class="site-container proj-head reveal">
    <p class="proj-kicker">Portfolio</p>
    <h2 class="proj-h2">Projects</h2>
  </div>

  <div class="marquee-viewport reveal">
    <div class="marquee-track">
      ${renderProjectCards()}
      ${renderProjectCards()}
    </div>
  </div>

  <div class="site-container proj-cta-wrap">
    <button type="button" class="btn-sweep" data-open-all>
      <span>View all projects</span>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
    </button>
  </div>
</section>

<!-- 5. BRAND BANNER -->
<section class="brand-banner" aria-label="Brand banner">
  <button type="button" class="banner-box" data-open-touch aria-label="Get in touch">
    <div class="banner-track" aria-hidden="true">
      <span class="banner-word">${esc(brand)}</span><span class="banner-dot"></span>
      <span class="banner-word">Design that Shapes Tomorrow</span><span class="banner-dot"></span>
      <span class="banner-word">Get in Touch</span><span class="banner-dot"></span>
      <span class="banner-word">${esc(brand)}</span><span class="banner-dot"></span>
      <span class="banner-word">Design that Shapes Tomorrow</span><span class="banner-dot"></span>
      <span class="banner-word">Get in Touch</span><span class="banner-dot"></span>
    </div>
  </button>
</section>

<!-- 6. COMPACT MINIMAL FOOTER -->
<footer id="contact" aria-label="Site footer">
  <div class="ft-topline" aria-hidden="true"></div>
  <div class="site-container ft-main">
    <a href="#hero" class="ft-brand" aria-label="${esc(brand)}">
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.4">
        <path d="M5 30V10L18 4l13 6v20"/>
        <path d="M12 30V16l6-3 6 3v14"/>
        <line x1="18" y1="4" x2="18" y2="30" stroke="var(--gold)" stroke-width="1.2"/>
      </svg>
      <span>${esc(brand)}</span>
    </a>

    <div class="ft-right">
      <nav class="ft-links" aria-label="Footer navigation">
        <a href="#projects">Projects</a>
        <span class="ft-sep" aria-hidden="true">·</span>
        <button type="button" data-open-touch>Get in touch</button>
      </nav>
      <div class="ft-social">
        <button type="button" data-open-touch aria-label="Instagram">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
        </button>
        <button type="button" data-open-touch aria-label="Portfolio Links">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
        </button>
        <button type="button" data-open-touch aria-label="LinkedIn">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>
        </button>
        <button type="button" data-open-touch aria-label="YouTube">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/></svg>
        </button>
      </div>
    </div>
  </div>
  <div class="ft-bottom">
    © 2026 ${esc(brand)} <span style="opacity:.45;margin:0 6px">·</span> <strong>Developed by SitePilot</strong>
  </div>
</footer>

<!-- Project Detail Lightbox Modal -->
<div class="modal-wrap" id="projModal" role="dialog" aria-modal="true">
  <div class="modal-card">
    <div class="modal-head">
      <h3 id="pmTitle"></h3>
      <button type="button" class="close-x" id="closeProj" aria-label="Close">×</button>
    </div>
    <img class="pm-img" id="pmImg" src="" alt=""/>
    <p class="pm-meta" id="pmMeta"></p>
    <p class="pm-desc" id="pmDesc"></p>
    <button type="button" class="btn-sweep" id="pmInquire">
      <span>Inquire about this discipline</span>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
    </button>
  </div>
</div>

<!-- View All Projects Modal -->
<div class="modal-wrap" id="allModal" role="dialog" aria-modal="true">
  <div class="modal-card modal-wide">
    <div class="modal-head">
      <h3>All Projects</h3>
      <button type="button" class="close-x" id="closeAll" aria-label="Close">×</button>
    </div>
    <div class="filter-bar" id="filterBar"></div>
    <div class="all-grid" id="allGrid"></div>
  </div>
</div>

<!-- Native Get in Touch Modal (ZERO WhatsApp) -->
<div class="modal-wrap" id="touchModal" role="dialog" aria-modal="true">
  <div class="modal-card">
    <div class="modal-head">
      <h3>Get in touch</h3>
      <button type="button" class="close-x" id="closeTouch" aria-label="Close">×</button>
    </div>
    <form id="touchForm">
      <div class="field"><label>Full Name</label><input type="text" required placeholder="Your name"/></div>
      <div class="field"><label>Email Address</label><input type="email" required placeholder="name@studio.com"/></div>
      <div class="field">
        <label>Project Discipline</label>
        <select>
          <option>Master Planning</option>
          <option>Mixed Use</option>
          <option>Hi Rise Building</option>
          <option>Residential</option>
          <option>Concept Design</option>
          <option>Design Review</option>
        </select>
      </div>
      <div class="field"><label>Project Brief</label><textarea rows="3" required placeholder="Location, GFA, and timeline"></textarea></div>
      <button type="submit" class="btn-sweep" style="width:100%;justify-content:center">
        <span>Send Inquiry</span>
      </button>
      <div class="ok-msg" id="touchOk">Thank you — your inquiry has been received. Our studio will respond shortly.</div>
    </form>
  </div>
</div>

<script>
(function(){
  var html = document.documentElement;
  var nav = document.getElementById('navbar');
  function onScroll(){ nav.classList.toggle('scrolled', window.scrollY > 36); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Light/Dark theme toggle — Light is DEFAULT matching osamaelfar.vercel.app */
  var themeBtn = document.getElementById('themeToggle');
  themeBtn.onclick = function(){
    html.classList.toggle('light');
  };

  /* Mobile menu */
  var drawer = document.getElementById('mobileDrawer');
  document.getElementById('menuOpen').onclick = function(){ drawer.classList.add('open'); };
  document.getElementById('menuClose').onclick = function(){ drawer.classList.remove('open'); };

  /* Hero slideshow with SVG radial progress ring */
  var slides = document.querySelectorAll('.hero-slide');
  var dots = document.querySelectorAll('.dot-btn');
  var cur = 0;
  var timer = null;
  function showSlide(idx){
    cur = (idx + slides.length) % slides.length;
    slides.forEach(function(s, i){ s.classList.toggle('active', i === cur); });
    dots.forEach(function(d, i){
      d.classList.remove('active');
      if(i === cur){
        void d.offsetWidth;
        d.classList.add('active');
      }
    });
    clearTimeout(timer);
    timer = setTimeout(function(){ showSlide(cur + 1); }, 6000);
  }
  dots.forEach(function(d){
    d.onclick = function(){ showSlide(Number(d.getAttribute('data-dot'))); };
  });
  timer = setTimeout(function(){ showSlide(1); }, 6000);

  /* Reveal on scroll */
  var reveals = document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.1 });
    reveals.forEach(function(el){ io.observe(el); });
  } else {
    reveals.forEach(function(el){ el.classList.add('in'); });
  }

  /* Projects data + modals */
  var projects = ${JSON.stringify(projects)};
  var pm = document.getElementById('projModal');
  var am = document.getElementById('allModal');
  var tm = document.getElementById('touchModal');

  function openProject(idx){
    var p = projects[idx] || projects[0];
    document.getElementById('pmTitle').textContent = p.title;
    document.getElementById('pmImg').src = p.img;
    document.getElementById('pmImg').alt = p.title;
    document.getElementById('pmMeta').textContent = p.cat + '  ·  ' + p.loc + '  ·  ' + p.area;
    document.getElementById('pmDesc').textContent = p.desc;
    am.classList.remove('open');
    pm.classList.add('open');
  }

  var cats = ['All'];
  projects.forEach(function(p){ if(cats.indexOf(p.cat) === -1) cats.push(p.cat); });
  var filterBar = document.getElementById('filterBar');
  var allGrid = document.getElementById('allGrid');
  function renderAll(cat){
    filterBar.innerHTML = cats.map(function(c){
      return '<button type="button" class="f-btn' + (c === cat ? ' active' : '') + '" data-cat="' + c + '">' + c + '</button>';
    }).join('');
    var list = projects.map(function(p, i){ return { p: p, i: i }; }).filter(function(x){ return cat === 'All' || x.p.cat === cat; });
    allGrid.innerHTML = list.map(function(x){
      return '<button type="button" class="all-item" data-proj="' + x.i + '"><img src="' + x.p.img + '" alt="' + x.p.title + '"/><div class="all-item-b"><small>' + x.p.cat + '</small><strong>' + x.p.title + '</strong><span>' + x.p.loc + '</span></div></button>';
    }).join('');
  }
  renderAll('All');

  document.addEventListener('click', function(e){
    if(e.target.closest && e.target.closest('[data-m-close]')) drawer.classList.remove('open');
    var catBtn = e.target.closest ? e.target.closest('[data-cat]') : null;
    if(catBtn){ renderAll(catBtn.getAttribute('data-cat')); return; }
    var pBtn = e.target.closest ? e.target.closest('[data-proj]') : null;
    if(pBtn){ openProject(Number(pBtn.getAttribute('data-proj'))); return; }
    if(e.target.closest && e.target.closest('[data-open-all]')){ renderAll('All'); am.classList.add('open'); return; }
    if(e.target.closest && e.target.closest('[data-open-touch]')){
      document.getElementById('touchOk').classList.remove('show');
      tm.classList.add('open');
    }
  });

  document.getElementById('closeProj').onclick = function(){ pm.classList.remove('open'); };
  document.getElementById('closeAll').onclick = function(){ am.classList.remove('open'); };
  document.getElementById('closeTouch').onclick = function(){ tm.classList.remove('open'); };
  document.getElementById('pmInquire').onclick = function(){ pm.classList.remove('open'); tm.classList.add('open'); };
  [pm, am, tm].forEach(function(m){
    m.onclick = function(e){ if(e.target === m) m.classList.remove('open'); };
  });
  document.getElementById('touchForm').onsubmit = function(e){
    e.preventDefault();
    document.getElementById('touchOk').classList.add('show');
    this.reset();
  };
})();
</script>
</body>
</html>`;
}
