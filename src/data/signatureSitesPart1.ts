export interface SignatureSiteContext {
  nameAR: string;
  nameEN: string;
  nameTR: string;
  city: string;
  phone: string;
  whatsapp: string;
  coverImage: string;
}

function esc(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Shared tiny vanilla-JS runtime embedded in every bespoke site:
 * - Instant AR / EN / TR switching with automatic RTL/LTR + data-i18n translation
 * - Smooth IntersectionObserver scroll-reveal animations
 * - Mobile menu toggle & interactive tabs/selectors
 */
export function sharedRuntimeScript(i18nJson: string): string {
  return `<script>
(function(){
  var DICT = ${i18nJson};
  var lang = 'ar';
  function applyLang(next){
    if(!DICT[next]) next = 'ar';
    lang = next;
    document.documentElement.lang = next;
    document.documentElement.dir = (next === 'ar') ? 'rtl' : 'ltr';
    var map = DICT[next];
    var els = document.querySelectorAll('[data-i18n]');
    for(var i=0;i<els.length;i++){
      var k = els[i].getAttribute('data-i18n');
      if(map[k] !== undefined) els[i].textContent = map[k];
    }
    var btns = document.querySelectorAll('[data-lang-btn]');
    for(var j=0;j<btns.length;j++){
      var active = btns[j].getAttribute('data-lang-btn') === next;
      btns[j].setAttribute('data-active', active ? '1' : '0');
    }
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('[data-lang-btn]') : null;
    if(b){ e.preventDefault(); applyLang(b.getAttribute('data-lang-btn')); }
    var tab = e.target.closest ? e.target.closest('[data-tab-target]') : null;
    if(tab){
      e.preventDefault();
      var group = tab.getAttribute('data-tab-group') || 'default';
      var target = tab.getAttribute('data-tab-target');
      document.querySelectorAll('[data-tab-group="'+group+'"]').forEach(function(t){
        t.setAttribute('data-active', t === tab ? '1' : '0');
      });
      document.querySelectorAll('[data-tab-panel="'+group+'"]').forEach(function(p){
        p.style.display = (p.getAttribute('data-tab-id') === target) ? '' : 'none';
      });
    }
  });
  if('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(en.isIntersecting){ en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach(function(el){ io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('is-in'); });
  }
  applyLang('ar');
})();
</script>`;
}

/**
 * 1. PEDIATRIC DENTAL (100/100 Exact Replica of miniksmiles.vercel.app/ar)
 * Exact Palette: Warm Cream (#fff7ee), Card (#fffbf6), Muted (#f3ede7), Primary Coral (#ffa8ae), Secondary Sky (#94dcff), Accent Butter (#ffdd94), Pink (#ffb3d7)
 * Marker: minik-coral-v4
 */
export function buildPediatricDentalHtml(ctx: SignatureSiteContext): string {
  const clinicImg = '/stock/sig-dental-clinic.webp';
  const i18n = {
    ar: {
      brand: ctx.nameAR,
      nav1: 'الخدمات', nav2: 'من نحن', nav3: 'الشهادات', cta: 'احجز الآن', langToggle: 'English',
      badge: 'تميز طب أسنان الأطفال',
      h1p1: 'رعاية', h1p2: 'أسنان', h1p3: 'طفلك',
      sub: 'جعل زيارات الأسنان ممتعة وخالية من التوتر للأطفال! رعاية أسنان الأطفال المتخصصة في بيئة مرحة ومريحة حيث كل ابتسامة مهمة.',
      ctaHero: 'احجز زيارتك', cta2: 'اعرف المزيد',
      famCount: '500+ عائلة سعيدة',
      st1v: '500+', st1l: 'مرضى سعداء',
      st2v: '10+', st2l: 'سنوات خبرة',
      st3v: '98%', st3l: 'معدل النجاح',
      st4v: '4.9/5', st4l: 'تقييمات 5 نجوم',
      srvTitle: 'خدماتنا', srvSub: 'رعاية أسنان الأطفال الشاملة المصممة لجعل كل زيارة تجربة إيجابية وممتعة لطفلك',
      s1t: 'الرعاية الوقائية', s1d: 'فحوصات منتظمة وتنظيف وعلاجات بالفلورايد للحفاظ على تلك الابتسامات صحية ومشرقة!',
      s2t: 'العلاجات اللطيفة', s2d: 'الحشوات والخلع والعلاجات التي تتم بأقصى درجات العناية والراحة لطفلك.',
      s3t: 'الرعاية الطارئة', s3d: 'استجابة سريعة لحالات الأسنان الطارئة — نحن هنا عندما تحتاجنا أكثر، ليلاً أو نهاراً!',
      s4t: 'التعليم والنصائح', s4d: 'تعليم الأطفال التنظيف الصحيح بالفرشاة والخيط والعادات الصحية التي تدوم مدى الحياة.',
      whyT1: 'لماذا تختار', whyT2: `${ctx.nameAR}؟`,
      whySub: 'نحن لسنا مجرد عيادة أسنان — نحن مكان يحب الأطفال زيارته! فريقنا متخصص في جعل رعاية الأسنان ممتعة ومريحة وتعليمية.',
      w1: 'أطباء أسنان أطفال متخصصون',
      w2: 'بيئة صديقة للأطفال',
      w3: 'أحدث التقنيات والأساليب',
      w4: 'جدولة مواعيد مرنة',
      w5: 'نقبل التأمين الصحي',
      w6: 'رعاية تركز على العائلة',
      howT1: 'كيف', howT2: 'يعمل',
      howSub: 'من الحجز إلى المغادرة بابتسامة مشرقة — إليك ما يمكن توقعه في عيادتنا',
      step1t: 'احجز زيارتك', step1d: 'حدد موعداً عبر الإنترنت من خلال نظام الحجز السهل لدينا — اختر وقتاً يناسبك!',
      step2t: 'الترحيب والراحة', step2d: 'نرحب بطفلك في مساحتنا المرحة والملونة المصممة لتشعر بالمرح والأمان.',
      step3t: 'فحص لطيف', step3d: 'يقوم أخصائيو طب أسنان الأطفال لدينا بإجراء فحص شامل ولكنه لطيف مع الكثير من التشجيع.',
      step4t: 'ابتسامة صحية!', step4d: 'غادر بابتسامة مشرقة ونصائح للعناية ومكافأة خاصة لكونك نجم أسنان!',
      bp1t: 'رعاية لطيفة', bp1s: 'بدون خوف أو ألم',
      bp2t: 'أجواء مرحة', bp2s: 'ألعاب وقصص للأطفال',
      bp3t: 'أطباء مختصون', bp3s: 'خبرة في نفسية الطفل',
      bp4t: 'ابتسامة مشرقة', bp4s: 'متابعة مستمرة للأسرة',
      funT1: 'حقائق ممتعة عن', funT2: 'الأسنان',
      funSub: 'تعلم صحة الأسنان يمكن أن يكون ممتعاً! إليك بعض الحقائق الرائعة التي يحبها الأطفال',
      f1: 'الأطفال لديهم 20 سن لبني تبدأ في التساقط حوالي سن 6 سنوات!',
      f2: 'نظّف لمدة دقيقتين، مرتين في اليوم — هذا 4 دقائق من قوة الابتسامة!',
      f3: 'الفواكه والخضروات المقرمشة تساعد في تنظيف الأسنان بشكل طبيعي!',
      f4: 'مينا الأسنان هي أقسى مادة في جسم الإنسان!',
      revT1: 'ماذا يقول', revT2: 'الآباء',
      revSub: 'لا تأخذ كلمتنا فقط — استمع إلى العائلات التي نخدمها!',
      r1n: 'فاطمة حسن', r1r: 'أم لطفلين', r1q: '"أطفالي يتطلعون بالفعل لزيارات الأسنان الآن! الفريق رائع والبيئة مرحبة للغاية."',
      r2n: 'أحمد محمد', r2r: 'أب لثلاثة', r2q: '"أفضل طبيب أسنان أطفال على الإطلاق! الصبر، اللطف، وتجهيز العيادة مذهل لطفلتي."',
      r3n: 'نور إبراهيم', r3r: 'أم', r3q: '"أفضل طبيب أسنان أطفال لدينا على الإطلاق! إنهم صبورون ولطيفون وقلق ابنتي اختفى تماماً."',
      r4n: 'ليلى رشيد', r4r: 'أم لطفل (5 سنوات)', r4q: '"المكان يبدو مثل روضة أطفال مبهجة وليس عيادة تقليدية، والطبيبة حنونة جداً."',
      faqT1: 'الأسئلة', faqT2: 'الشائعة',
      faqSub: 'لديك أسئلة؟ لدينا إجابات! إليك بعض الأسئلة الشائعة من الآباء',
      q1: 'متى يجب أن يزور طفلي طبيب الأسنان لأول مرة؟',
      a1: 'نوصي بأول زيارة لطبيب الأسنان في سن 1 أو خلال 6 أشهر بعد ظهور أول سن. الزيارات المبكرة تساعد في إنشاء عادات جيدة واكتشاف أي مشاكل مبكراً!',
      q2: 'كيف يمكنني تحضير طفلي لزيارته الأولى؟',
      a2: 'تحدث بإيجابية عن طبيب الأسنان، اقرأ كتباً عن زيارات الأسنان، وأخبرهم أنها فحص ممتع لابتسامتهم. نجعل كل زيارة ممتعة وخالية من التوتر!',
      q3: 'هل تقبلون تأمين الأسنان؟',
      a3: 'نعم! نحن نعمل مع معظم مقدمي تأمين الأسنان الرئيسيين. اتصل بنا للتحقق من تغطية خطتك المحددة.',
      q4: 'ماذا لو احتاج طفلي إلى حشو؟',
      a4: 'نستخدم تقنيات لطيفة ونشرح كل شيء بمصطلحات صديقة للأطفال. هدفنا هو جعل العلاج مريحاً مع بناء الثقة والثقة بالنفس.',
      ctaT1: 'هل أنت مستعد لإعطاء طفلك', ctaT2: 'ابتسامة صحية؟',
      ctaSub: `احجز موعدك اليوم واختبر فرق ${ctx.nameAR}! لا يمكننا الانتظار لمقابلة عائلتك.`,
      ctaBtn: 'احجز زيارتك الآن',
      fCol1: 'الخدمات', fL1a: 'جميع الخدمات', fL1b: 'الرعاية الوقائية', fL1c: 'العلاجات اللطيفة', fL1d: 'الرعاية الطارئة',
      fCol2: 'الموارد', fL2a: 'اتصل بنا', fL2b: 'من نحن', fL2c: 'الخدمات', fL2d: 'الشهادات',
      fAddr: `${ctx.city} · ${ctx.phone}`,
      fCol3: 'انضم إلى مجتمعنا', fSubDesc: 'اشترك للحصول على رؤى حصرية لرعاية الأسنان وعروض خاصة',
      fEmailPh: 'عنوان البريد الإلكتروني', fSubBtn: 'اشترك', fSubOk: 'تم اشتراكك بنجاح! شكراً لانضمامك.',
      copy: `© ${new Date().getFullYear()} ${ctx.nameAR}. تم التطوير بواسطة SitePilot`,
    },
    en: {
      brand: ctx.nameEN,
      nav1: 'Services', nav2: 'About Us', nav3: 'Testimonials', cta: 'Book Now', langToggle: 'Türkçe',
      badge: 'Pediatric Dentistry Excellence',
      h1p1: 'Caring for', h1p2: 'Your Child’s', h1p3: 'Smile',
      sub: 'Making dental visits fun and stress-free for kids! Specialized pediatric dental care in a cheerful, comfortable space where every smile matters.',
      ctaHero: 'Book Your Visit', cta2: 'Learn More',
      famCount: '500+ Happy Families',
      st1v: '500+', st1l: 'Happy Patients',
      st2v: '10+', st2l: 'Years Experience',
      st3v: '98%', st3l: 'Success Rate',
      st4v: '4.9/5', st4l: '5-Star Reviews',
      srvTitle: 'Our Services', srvSub: 'Comprehensive pediatric dental care designed to make every visit a positive, joyful experience for your child',
      s1t: 'Preventive Care', s1d: 'Regular checkups, gentle cleanings, and fluoride care keeping young smiles bright and healthy!',
      s2t: 'Gentle Treatments', s2d: 'Fillings and pediatric care delivered with maximum gentleness and child-first comfort.',
      s3t: 'Emergency Care', s3d: 'Rapid caring response for dental emergencies—we are here when you need us most, day or night!',
      s4t: 'Education & Tips', s4d: 'Teaching children proper brushing, flossing, and cheerful smile habits that last a lifetime.',
      whyT1: 'Why Choose', whyT2: `${ctx.nameEN}?`,
      whySub: 'We are not just a dental clinic—we are a joyful destination kids look forward to visiting! Every detail is tailored for calm comfort.',
      w1: 'Pediatric Dental Specialists',
      w2: 'Kid-Friendly Playful Space',
      w3: 'Latest Gentle Techniques',
      w4: 'Flexible Family Scheduling',
      w5: 'Dental Insurance Accepted',
      w6: 'Family-Centered Care',
      howT1: 'How It', howT2: 'Works',
      howSub: 'From booking to leaving with a proud, shining smile—here is what awaits your family',
      step1t: 'Book Your Visit', step1d: 'Schedule effortlessly in seconds and choose the time slot that suits your family!',
      step2t: 'Warm Welcome', step2d: 'We welcome your child into a playful, colorful atmosphere built to feel cozy and safe.',
      step3t: 'Gentle Checkup', step3d: 'Our pediatric dentists deliver a calm, attentive checkup filled with warmth and praise.',
      step4t: 'Healthy Smile!', step4d: 'Walk out with a bright smile, home care guidance, and a Smile Star reward!',
      bp1t: 'Gentle Care', bp1s: 'Zero anxiety or rush',
      bp2t: 'Playful Space', bp2s: 'Toys & storybook corners',
      bp3t: 'Kid Specialists', bp3s: 'Trained in child comfort',
      bp4t: 'Healthy Smiles', bp4s: 'Guided family follow-ups',
      funT1: 'Fun Dental', funT2: 'Facts',
      funSub: 'Learning about oral health can be delightful! Cool facts kids love:',
      f1: 'Children have 20 baby teeth that begin wiggling out around age 6!',
      f2: 'Brush for 2 minutes twice a day—that equals 4 minutes of smile superpower!',
      f3: 'Crunchy fruits and vegetables help clean teeth naturally while snacking!',
      f4: 'Tooth enamel is the hardest substance inside the human body!',
      revT1: 'What Parents', revT2: 'Say',
      revSub: 'Do not take our word for it—listen to the families we serve every week!',
      r1n: 'Fatima Hassan', r1r: 'Mom of two', r1q: '"My kids genuinely look forward to dentist visits now! The team and cheerful setup are incredible."',
      r2n: 'Ahmed Mohamed', r2r: 'Dad of three', r2q: '"Best pediatric dental team ever! So patient, kind, and calm with little ones."',
      r3n: 'Sara Al-Ali', r3r: 'Mom of a 6-year-old', r3q: '"My son used to dread clinics; here he left smiling proudly with his Smile Hero prize!"',
      r4n: 'Laila Rashid', r4r: 'Mom of a 5-year-old', r4q: '"Feels like an inspiring kids studio rather than a traditional medical office!"',
      faqT1: 'Frequently Asked', faqT2: 'Questions',
      faqSub: 'Have questions? We have answers! Quick info parents ask most often',
      q1: 'When should my child visit the dentist for the first time?',
      a1: 'We recommend the very first visit by age 1 or within 6 months of the first tooth emerging to build lifelong healthy habits.',
      q2: 'How can I prepare my child for their first appointment?',
      a2: 'Talk cheerfully about counting healthy teeth and reading fun dental storybooks—we make every step upbeat and stress-free!',
      q3: 'Do you accept dental insurance?',
      a3: 'Yes! We partner with major dental insurance providers and offer flexible family care plans.',
      q4: 'What if my child needs a filling?',
      a4: 'We apply extra-gentle techniques and child-friendly explanations so young patients stay relaxed and confident.',
      ctaT1: 'Ready to Give Your Child a', ctaT2: 'Healthy Smile?',
      ctaSub: `Book your appointment today and experience ${ctx.nameEN}! We cannot wait to meet your family.`,
      ctaBtn: 'Book Your Visit Now',
      fCol1: 'Services', fL1a: 'All Services', fL1b: 'Preventive Care', fL1c: 'Gentle Treatments', fL1d: 'Emergency Care',
      fCol2: 'Resources', fL2a: 'Contact Us', fL2b: 'About Us', fL2c: 'Services', fL2d: 'Testimonials',
      fAddr: `${ctx.city} · ${ctx.phone}`,
      fCol3: 'Join Our Community', fSubDesc: 'Subscribe for exclusive pediatric dental insights and special family offers',
      fEmailPh: 'Email Address', fSubBtn: 'Subscribe', fSubOk: 'Subscribed successfully! Thank you for joining.',
      copy: `© ${new Date().getFullYear()} ${ctx.nameEN}. Powered by SitePilot`,
    },
    tr: {
      brand: ctx.nameTR,
      nav1: 'Hizmetler', nav2: 'Hakkımızda', nav3: 'Yorumlar', cta: 'Randevu Al', langToggle: 'العربية',
      badge: 'Çocuk Diş Hekimliğinde Mükemmellik',
      h1p1: 'Çocuğunuzun', h1p2: 'Gülüşüne', h1p3: 'Özen',
      sub: 'Diş hekimi ziyaretlerini çocuklar için eğlenceli ve stressiz hale getiriyoruz! Her gülüşün değerli olduğu renkli ve konforlu pedodonti deneyimi.',
      ctaHero: 'Randevu Al', cta2: 'Daha Fazla Bilgi',
      famCount: '500+ Mutlu Aile',
      st1v: '500+', st1l: 'Mutlu Hasta',
      st2v: '10+', st2l: 'Yıllık Deneyim',
      st3v: '%98', st3l: 'Başarı Oranı',
      st4v: '4.9/5', st4l: '5 Yıldızlı Yorum',
      srvTitle: 'Hizmetlerimiz', srvSub: 'Her ziyareti çocuğunuz için pozitif ve neşeli bir deneyime dönüştüren kapsamlı çocuk diş bakımı',
      s1t: 'Koruyucu Bakım', s1d: 'Küçük gülüşleri parlak ve sağlıklı tutmak için düzenli kontroller, temizlik ve flor bakımı!',
      s2t: 'Nazik Tedaviler', s2d: 'Çocuğunuzun konforunu en önde tutan şefkatli ve ağrısız pedodonti uygulamaları.',
      s3t: 'Acil Bakım', s3d: 'Çocuk diş acillerinde gece gündüz yanınızda hızlı ve güven veren destek!',
      s4t: 'Eğitim & İpuçları', s4d: 'Ömür boyu sürecek doğru fırçalama ve diş bakımı alışkanlıklarını eğlenceyle öğretiyoruz.',
      whyT1: 'Neden', whyT2: `${ctx.nameTR}?`,
      whySub: 'Sadece bir diş kliniği değiliz — çocukların keyifle gelmeyi beklediği neşeli bir yeriz!',
      w1: 'Uzman Pedodonti Hekimleri',
      w2: 'Çocuk Dostu Renkli Ortam',
      w3: 'En Yeni Nazik Teknolojiler',
      w4: 'Esnek Aile Randevuları',
      w5: 'Sigorta Anlaşmalı Hizmet',
      w6: 'Aile Odaklı Sıcak Bakım',
      howT1: 'Süreç Nasıl', howT2: 'İşler',
      howSub: 'Randevudan parlak bir gülüşle ayrılmaya kadar kliniğimizde sizi bekleyen adımlar',
      step1t: 'Randevu Alın', step1d: 'Saniyeler içinde kolayca randevu oluşturun ve ailenize uygun saati seçin!',
      step2t: 'Sıcak Karşılama', step2d: 'Çocuğunuzu kendini güvende ve mutlu hissedeceği renkli alanımızda karşılıyoruz.',
      step3t: 'Nazik Muayene', step3d: 'Pedodonti uzmanlarımız bol teşvik ve güler yüzle kapsamlı ama sakin bir kontrol yapar.',
      step4t: 'Sağlıklı Gülüş!', step4d: 'Ev bakım rehberi ve özel Diş Yıldızı ödülüyle mutlu bir gülüşle ayrılın!',
      bp1t: 'Nazik Bakım', bp1s: 'Korkusuz ve sakin',
      bp2t: 'Neşeli Ortam', bp2s: 'Oyun ve hikâye köşesi',
      bp3t: 'Uzman Kadro', bp3s: 'Çocuk psikolojisine uygun',
      bp4t: 'Sağlıklı Gülüş', bp4s: 'Düzenli aile takibi',
      funT1: 'Eğlenceli Diş', funT2: 'Bilgileri',
      funSub: 'Diş sağlığını öğrenmek çok eğlenceli! Çocukların bayıldığı harika bilgiler:',
      f1: 'Çocukların 6 yaş civarında değişmeye başlayan 20 adet süt dişi vardır!',
      f2: 'Günde iki kez 2 dakika fırçalayın — günde 4 dakika gülüş süper gücü!',
      f3: 'Kıtır meyve ve sebzeler dişleri doğal olarak temizlemeye yardımcı olur!',
      f4: 'Diş minesi insan vücudundaki en sert maddedir!',
      revT1: 'Aileler Ne', revT2: 'Diyor',
      revSub: 'Sadece bizim sözümüze değil, hizmet verdiğimiz mutlu ailelere kulak verin!',
      r1n: 'Fatma Hasan', r1r: 'İki çocuk annesi', r1q: '"Çocuklarım artık diş kontrollerini dört gözle bekliyor! Ekip harika ve ortam çok sıcak."',
      r2n: 'Ahmet Mehmet', r2r: 'Üç çocuk babası', r2q: '"Şimdiye kadarki en iyi çocuk diş kliniği! Sabır ve şefkatleriyle olağanüstüler."',
      r3n: 'Sare Ali', r3r: '6 yaş velisi', r3q: '"Oğlum eskiden korkardı, şimdi Gülüş Kahramanı ödülüyle gülerek ayrılıyor!"',
      r4n: 'Leyla Raşit', r4r: '5 yaş velisi', r4q: '"Klasik bir klinik değil, çocukların sevdiği neşeli bir oyun evi gibi!"',
      faqT1: 'Sıkça Sorulan', faqT2: 'Sorular',
      faqSub: 'Sorularınız mı var? Velilerin en sık merak ettiği yanıtlar burada!',
      q1: 'Çocuğum ilk kez ne zaman diş hekimine gitmeli?',
      a1: 'İlk diş çıktıktan sonraki 6 ay içinde veya 1 yaş civarında ilk tanışma ziyaretini öneriyoruz.',
      q2: 'İlk ziyaret için çocuğumu nasıl hazırlayabilirim?',
      a2: 'Dişleri sayacağımız eğlenceli bir maceradan bahsedin — her ziyareti keyifli ve stressiz kılıyoruz!',
      q3: 'Sağlık sigortası kabul ediyor musunuz?',
      a3: 'Evet! Birçok özel sağlık ve diş sigortası ile anlaşmalı esnek planlar sunuyoruz.',
      q4: 'Çocuğumun dolguya ihtiyacı olursa ne olur?',
      a4: 'Ağrısız, nazik yöntemler kullanıyor ve her adımı çocuğun güvenini artıracak şekilde anlatıyoruz.',
      ctaT1: 'Çocuğunuza Sağlıklı Bir', ctaT2: 'Gülüş Vermeye Hazır mısınız?',
      ctaSub: `Bugün randevunuzu alın ve ${ctx.nameTR} farkını deneyimleyin! Ailenizle tanışmayı bekliyoruz.`,
      ctaBtn: 'Hemen Randevu Al',
      fCol1: 'Hizmetler', fL1a: 'Tüm Hizmetler', fL1b: 'Koruyucu Bakım', fL1c: 'Nazik Tedaviler', fL1d: 'Acil Bakım',
      fCol2: 'Kaynaklar', fL2a: 'Bize Ulaşın', fL2b: 'Hakkımızda', fL2c: 'Hizmetler', fL2d: 'Yorumlar',
      fAddr: `${ctx.city} · ${ctx.phone}`,
      fCol3: 'Topluluğumuza Katılın', fSubDesc: 'Özel diş bakımı ipuçları ve aile fırsatları için bültenimize katılın',
      fEmailPh: 'E-posta Adresiniz', fSubBtn: 'Abone Ol', fSubOk: 'Aboneliğiniz tamamlandı! Teşekkürler.',
      copy: `© ${new Date().getFullYear()} ${ctx.nameTR}. SitePilot tarafından geliştirildi`,
    },
  };

  const extraScript = `<script>
(function(){
  document.addEventListener('click', function(e){
    var q = e.target.closest ? e.target.closest('[data-faq-btn]') : null;
    if(q){
      e.preventDefault();
      var item = q.closest('[data-faq-item]');
      if(item){
        var isOpen = item.getAttribute('data-open') === '1';
        document.querySelectorAll('[data-faq-item]').forEach(function(el){ el.setAttribute('data-open', '0'); });
        item.setAttribute('data-open', isOpen ? '0' : '1');
      }
      return;
    }
    var cycle = e.target.closest ? e.target.closest('[data-cycle-lang]') : null;
    if(cycle){
      e.preventDefault();
      var cur = document.documentElement.lang || 'ar';
      var next = cur === 'ar' ? 'en' : cur === 'en' ? 'tr' : 'ar';
      var targetBtn = document.querySelector('[data-lang-btn="' + next + '"]');
      if(targetBtn){ targetBtn.click(); }
    }
  });
  var form = document.getElementById('footer-news-form');
  if(form){
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var inp = form.querySelector('input[type="email"]');
      var okEl = document.getElementById('footer-news-ok');
      if(inp && inp.value.trim()){
        inp.value = '';
        if(okEl) okEl.style.display = 'block';
      }
    });
  }
})();
</script>`;

  const shortEnLogo = (ctx.nameEN || 'BASMA SMILES').toUpperCase().split(/\s+/).slice(0, 2);
  const logoLine1 = esc(shortEnLogo[0] || 'BASMA');
  const logoLine2 = esc(shortEnLogo[1] || 'SMILES');

  return `<!DOCTYPE html>
<!-- minik-exact-v6 -->
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(ctx.nameAR)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@500;600;700;800;900&family=Fredoka:wght@600;700&family=Poppins:wght@500;600;700;800&display=swap" rel="stylesheet" />
<style>
  :root{
    --bg:#fff7ee;
    --card:#fffbf6;
    --fg:#11161f;
    --muted:#f3ede7;
    --muted-fg:#4f5661;
    --primary:#ffa8ae;
    --primary-fg:#fff7ee;
    --secondary:#94dcff;
    --accent:#ffdd94;
    --chart4:#ffb3d7;
    --border:#e7dcd0;
  }
  *{box-sizing:border-box;margin:0;padding:0}
  html{scroll-behavior:smooth}
  body{font-family:'Cairo','Poppins',system-ui,sans-serif;background:var(--bg);color:var(--fg);line-height:1.65;overflow-x:hidden;position:relative}
  a{text-decoration:none;color:inherit}
  .container{max-width:1280px;margin:0 auto;padding:0 24px;position:relative;z-index:2}

  /* Ambient Soft Pastel Blobs (Exact Minik Smiles) */
  .pastel-orbs{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0}
  .orb{position:absolute;border-radius:999px;filter:blur(64px);opacity:.38;animation:orbFloat 12s ease-in-out infinite alternate}
  .orb1{top:80px;left:40px;width:170px;height:170px;background:rgba(255,168,174,.55)}
  .orb2{top:160px;right:80px;width:190px;height:190px;background:rgba(148,220,255,.55);animation-delay:-3s}
  .orb3{bottom:160px;left:25%;width:180px;height:180px;background:rgba(255,221,148,.6);animation-delay:-6s}
  .orb4{bottom:80px;right:33%;width:150px;height:150px;background:rgba(255,179,215,.55);animation-delay:-9s}
  @keyframes orbFloat{from{transform:translate(0,0) scale(1)}to{transform:translate(16px,-18px) scale(1.08)}}

  /* Sticky Navbar locked to LTR layout (Logo Far Left, Nav Center, Lang + Book CTA Far Right with WHITE text) */
  .nav{position:sticky;top:0;z-index:50;backdrop-filter:blur(16px);background:rgba(255,247,238,.90);border-bottom:2px solid rgba(255,168,174,.20)}
  .nav-in{max-width:1280px;margin:0 auto;padding:12px 24px;display:flex;align-items:center;justify-content:space-between;gap:16px}
  .logo-svg{display:flex;align-items:center;gap:4px;flex-shrink:0}
  .nav-links{display:flex;align-items:center;gap:32px;font-size:15px;font-weight:600;color:rgba(17,22,31,.72)}
  .nav-links a:hover{color:var(--primary)}
  .nav-actions{display:flex;align-items:center;gap:12px;flex-shrink:0}
  .btn-lang-pill{height:40px;padding:0 18px;border-radius:999px;border:2px solid var(--primary);background:transparent;color:var(--primary);font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;transition:.2s;display:inline-flex;align-items:center;gap:6px}
  .btn-lang-pill:hover{background:rgba(255,168,174,.12)}
  .lang-mini{display:none}
  .btn-coral{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 24px;border-radius:999px;background:var(--primary);color:var(--primary-fg);font-size:14px;font-weight:700;box-shadow:0 10px 25px -8px rgba(255,168,174,.85);transition:all .25s}
  .btn-coral svg{transition:transform .25s}
  .btn-coral:hover{transform:translateY(-2px);background:#ff9aa1;box-shadow:0 16px 32px -8px rgba(255,168,174,.95)}
  .btn-coral:hover svg{transform:translateX(-4px)}
  [dir="ltr"] .btn-coral:hover svg{transform:translateX(4px)}
  .btn-outline-coral{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:15px 32px;border-radius:999px;background:transparent;border:2px solid var(--primary);color:var(--primary);font-size:17px;font-weight:700;transition:all .25s}
  .btn-outline-coral:hover{background:rgba(255,168,174,.12);transform:translateY(-2px)}

  /* Hero Section — 3 columns (2 text + 1 transparent cartoon illustration) */
  .hero{min-height:88vh;display:flex;align-items:center;padding:56px 0 64px;position:relative;overflow:hidden}
  .hero-grid{display:grid;grid-template-columns:2fr 1fr;gap:48px;align-items:center}
  .hero-pill{display:inline-flex;align-items:center;gap:8px;padding:8px 20px;border-radius:999px;background:rgba(148,220,255,.5);border:2px solid var(--secondary);color:var(--fg);font-size:14px;font-weight:600;margin-bottom:22px}
  .hero h1{font-size:clamp(46px,6.8vw,76px);line-height:1.12;font-weight:800;color:#11161f;margin-bottom:24px}
  .hero h1 .pink{color:var(--primary)}
  .hero-sub{font-size:19px;color:#11161f;max-width:650px;margin-bottom:30px;line-height:1.7}
  .hero-btns{display:flex;flex-wrap:wrap;gap:16px;margin-bottom:30px}
  .hero-btns .btn-coral{height:auto;padding:16px 34px;font-size:18px;box-shadow:0 18px 34px -10px rgba(255,168,174,.9)}
  .fam-row{display:flex;align-items:center;gap:24px;flex-wrap:wrap;padding-top:10px}
  .avatars{display:flex;align-items:center}
  .av{width:48px;height:48px;border-radius:999px;border:4px solid var(--bg);display:grid;place-items:center;font-size:21px;margin-inline-start:-12px;animation:popBounce .6s ease both;transition:transform .25s}
  .av:hover{transform:translateY(-4px) scale(1.12)}
  .av:first-child{margin-inline-start:0}
  @keyframes popBounce{0%{transform:scale(.6)}70%{transform:scale(1.08)}100%{transform:scale(1)}}
  .pink-stars{color:var(--primary);letter-spacing:2px;font-size:16px}

  /* Transparent Vector Mascot Stage (NO BOX / NO BORDER + Interactive Hover) */
  .hero-mascot{position:relative;display:flex;justify-content:center;align-items:center;cursor:pointer}
  .mascot-svg-wrap{position:relative;z-index:2;width:100%;max-width:390px;animation:mascotTilt 5.5s ease-in-out infinite;transition:transform .4s cubic-bezier(.34,1.56,.64,1)}
  .hero-mascot:hover .mascot-svg-wrap{animation-play-state:paused;transform:scale(1.05) rotate(3deg) translateY(-6px)}
  @keyframes mascotTilt{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-12px) rotate(2deg)}}
  .floating-tooth{animation:toothBob 3.6s ease-in-out infinite;transform-origin:112px 115px;transition:transform .35s}
  .hero-mascot:hover .floating-tooth{transform:scale(1.12) rotate(-8deg)}
  @keyframes toothBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
  .mascot-glow1{position:absolute;bottom:-30px;right:-24px;width:230px;height:230px;border-radius:999px;background:rgba(148,220,255,.32);filter:blur(48px);z-index:1}
  .mascot-glow2{position:absolute;top:-24px;left:-24px;width:190px;height:190px;border-radius:999px;background:rgba(255,221,148,.35);filter:blur(44px);z-index:1}

  /* Stats Bar */
  .stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;padding:0 0 48px}
  .stat-card{background:rgba(255,251,246,.80);backdrop-filter:blur(10px);border:2px solid rgba(255,168,174,.3);border-radius:24px;padding:24px 16px;text-align:center;transition:all .25s;cursor:pointer}
  .stat-card:nth-child(even){border-color:rgba(148,220,255,.35)}
  .stat-card:hover{transform:translateY(-6px);box-shadow:0 20px 40px -18px rgba(255,168,174,.45);border-color:var(--primary)}
  .stat-card:nth-child(even):hover{border-color:var(--secondary);box-shadow:0 20px 40px -18px rgba(148,220,255,.5)}
  .stat-ico{width:64px;height:64px;margin:0 auto 12px;border-radius:18px;background:var(--primary);color:var(--primary-fg);display:grid;place-items:center;font-size:28px;box-shadow:0 10px 24px -8px rgba(255,168,174,.8);transition:transform .35s cubic-bezier(.34,1.56,.64,1)}
  .stat-card:hover .stat-ico{transform:scale(1.14) rotate(-8deg)}
  .stat-card:nth-child(even) .stat-ico{background:var(--secondary);color:var(--fg);box-shadow:0 10px 24px -8px rgba(148,220,255,.8)}
  .stat-val{font-size:38px;font-weight:800;color:var(--primary);line-height:1.1;margin-bottom:4px}
  .stat-card:nth-child(even) .stat-val{color:var(--secondary)}
  .stat-lbl{font-size:15px;font-weight:600;color:var(--muted-fg)}

  section.sec{padding:76px 0}
  .sec-muted{background:rgba(243,237,231,.30)}
  .sec-head{text-align:center;max-width:720px;margin:0 auto 56px}
  .sec-head h2{font-size:clamp(32px,4.2vw,48px);font-weight:800;line-height:1.2;margin-bottom:14px;color:var(--fg)}
  .sec-head h2 .pink,.why-h .pink,.cta-full h2 .pink{color:var(--primary)}
  .sec-head h2 .sky,.why-h .sky,.cta-full h2 .sky{color:var(--secondary)}
  .sec-head p{font-size:19px;color:var(--muted-fg)}

  /* Services */
  .srv-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:24px}
  .srv-card{background:rgba(255,251,246,.92);border:2px solid rgba(255,168,174,.32);border-radius:24px;padding:30px 24px;transition:all .3s;text-align:center}
  .srv-card:nth-child(even){border-color:rgba(148,220,255,.38)}
  .srv-card:hover{transform:translateY(-8px);border-color:var(--primary);box-shadow:0 24px 48px -18px rgba(255,168,174,.45)}
  .srv-card:nth-child(even):hover{border-color:var(--secondary);box-shadow:0 24px 48px -18px rgba(148,220,255,.45)}
  .srv-ico{width:80px;height:80px;border-radius:22px;display:grid;place-items:center;font-size:38px;margin:0 auto 18px;transition:transform .38s cubic-bezier(.34,1.56,.64,1)}
  .srv-card:hover .srv-ico{transform:scale(1.16) rotate(8deg)}
  .srv-card h3{font-size:21px;font-weight:800;margin-bottom:10px;color:var(--primary);transition:transform .25s}
  .srv-card:nth-child(even) h3{color:var(--secondary)}
  .srv-card:hover h3{transform:scale(1.04)}
  .srv-card p{font-size:15px;color:var(--muted-fg)}

  /* Why Choose Us */
  .why-grid{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center}
  .why-photo{border-radius:24px;overflow:hidden;border:4px solid rgba(148,220,255,.35);box-shadow:0 28px 60px -22px rgba(17,22,31,.25);aspect-ratio:1/1}
  .why-photo img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .6s}
  .why-photo:hover img{transform:scale(1.05)}
  .why-h{font-size:clamp(30px,4vw,46px);font-weight:800;line-height:1.2;margin-bottom:16px;color:var(--fg)}
  .why-list{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:26px}
  .why-item{background:rgba(255,168,174,.10);border:2px solid rgba(255,168,174,.22);border-radius:18px;padding:14px 16px;font-size:14.5px;font-weight:700;display:flex;align-items:center;gap:10px;transition:.25s}
  .why-item:nth-child(even){background:rgba(148,220,255,.10);border-color:rgba(148,220,255,.25)}
  .why-item:hover{border-color:var(--primary);transform:translateY(-2px)}
  .why-item:nth-child(even):hover{border-color:var(--secondary)}
  .w-chk{width:26px;height:26px;border-radius:999px;background:var(--primary);color:var(--primary-fg);display:grid;place-items:center;font-weight:900;flex-shrink:0;transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
  .why-item:nth-child(even) .w-chk{background:var(--secondary);color:var(--fg)}
  .why-item:hover .w-chk{transform:scale(1.18) rotate(-10deg)}

  /* Steps + Brand Panels Strip */
  .how-sec{position:relative;overflow:hidden;background:linear-gradient(135deg,rgba(255,168,174,.05),rgba(148,220,255,.06),rgba(255,221,148,.05))}
  .steps-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;position:relative}
  .step-card{background:var(--card);border:2px solid transparent;border-radius:24px;padding:24px;box-shadow:0 8px 24px -12px rgba(17,22,31,.08);transition:.25s;position:relative}
  .step-card:hover{border-color:rgba(255,168,174,.4);transform:translateY(-5px);box-shadow:0 20px 38px -18px rgba(255,168,174,.45)}
  .step-num{width:64px;height:64px;border-radius:999px;border:2px solid var(--secondary);color:var(--secondary);font-size:24px;font-weight:800;display:grid;place-items:center;margin-bottom:14px;box-shadow:0 10px 22px -12px rgba(148,220,255,.6);transition:transform .35s cubic-bezier(.34,1.56,.64,1),background .25s,color .25s}
  .step-card:hover .step-num{transform:scale(1.12) rotate(8deg);background:var(--secondary);color:var(--fg)}
  .step-card h3{font-size:22px;font-weight:800;color:var(--primary);margin-bottom:8px}
  .step-card p{font-size:15px;color:var(--muted-fg)}

  .brand-panels{margin-top:64px;max-width:920px;margin-inline:auto;border-radius:24px;overflow:hidden;box-shadow:0 26px 60px -20px rgba(17,22,31,.2);border:3px solid #fff;display:grid;grid-template-columns:repeat(4,1fr);background:#fff}
  .b-panel{padding:28px 18px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;transition:transform .3s}
  .b-panel:nth-child(1){background:#ffd9dc}
  .b-panel:nth-child(2){background:#cdeeff}
  .b-panel:nth-child(3){background:#ffebc2}
  .b-panel:nth-child(4){background:#ffd5eb}
  .b-panel .em{font-size:40px;line-height:1;transition:transform .35s cubic-bezier(.34,1.56,.64,1)}
  .b-panel:hover .em{transform:scale(1.2) rotate(8deg)}
  .b-panel h4{font-size:16px;font-weight:900;color:var(--fg)}
  .b-panel small{font-size:12.5px;color:#334155;font-weight:600}

  /* Fun Tooth Facts */
  .facts-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:24px}
  .fact{background:rgba(255,251,246,.92);border-radius:24px;padding:30px;border:2px solid rgba(255,168,174,.35);box-shadow:0 10px 26px -14px rgba(17,22,31,.12);transform:rotate(-2deg);transition:all .35s cubic-bezier(.34,1.56,.64,1);cursor:pointer}
  .fact:nth-child(2){border-color:rgba(148,220,255,.45);transform:rotate(2deg)}
  .fact:nth-child(3){border-color:rgba(255,221,148,.55);transform:rotate(-1.5deg)}
  .fact:nth-child(4){border-color:rgba(255,179,215,.45);transform:rotate(2deg)}
  .fact:hover{transform:rotate(0deg) translateY(-8px) scale(1.02);box-shadow:0 22px 44px -18px rgba(17,22,31,.18);border-color:var(--primary)}
  .fact:nth-child(2):hover{border-color:var(--secondary)}
  .fact:nth-child(3):hover{border-color:var(--accent)}
  .fact-em{font-size:56px;line-height:1;margin-bottom:14px;display:inline-block;transition:transform .4s cubic-bezier(.34,1.56,.64,1)}
  .fact:hover .fact-em{transform:scale(1.18) rotate(-10deg) translateY(-3px)}
  .fact p{font-size:15.5px;font-weight:600;color:var(--fg)}

  /* Parent Testimonials Marquee */
  .rev-marquee{overflow:hidden;padding:8px 0}
  .rev-track{display:flex;gap:28px;width:max-content;animation:revSlide 36s linear infinite}
  .rev-marquee:hover .rev-track{animation-play-state:paused}
  @keyframes revSlide{from{transform:translateX(0)}to{transform:translateX(-50%)}}
  .rev-card{width:380px;flex-shrink:0;background:rgba(255,251,246,.92);border:2px solid var(--border);border-radius:24px;padding:26px;transition:all .25s}
  .rev-card:hover{border-color:var(--primary);box-shadow:0 22px 44px -18px rgba(255,168,174,.45)}
  .rev-top{display:flex;align-items:center;gap:14px;margin-bottom:14px}
  .rev-av{width:54px;height:54px;border-radius:999px;background:var(--primary);color:#fff;font-weight:800;font-size:21px;display:grid;place-items:center;flex-shrink:0;box-shadow:0 10px 20px -8px rgba(255,168,174,.7)}
  .rev-card:nth-child(even) .rev-av{background:var(--secondary);color:var(--fg)}
  .rev-stars{color:var(--chart4);letter-spacing:2px;font-size:16px;margin-bottom:12px}
  .rev-card q{display:block;font-size:15px;color:var(--fg);line-height:1.7}

  /* FAQ Accordion */
  .faq-list{max-width:780px;margin:0 auto;display:grid;gap:14px}
  .faq-item{background:var(--card);border:2px solid var(--border);border-radius:22px;overflow:hidden;transition:border-color .25s}
  .faq-item[data-open="1"]{border-color:var(--primary)}
  .faq-q{width:100%;border:0;background:transparent;padding:20px 24px;display:flex;align-items:center;justify-content:space-between;gap:14px;text-align:start;font:800 16px/1.4 'Cairo',sans-serif;color:var(--fg);cursor:pointer}
  .faq-plus{width:30px;height:30px;border-radius:999px;background:rgba(255,168,174,.25);color:#d95d67;display:grid;place-items:center;font-weight:900;transition:transform .25s;flex-shrink:0}
  .faq-item[data-open="1"] .faq-plus{transform:rotate(45deg);background:var(--primary);color:#fff}
  .faq-a{display:none;padding:0 24px 20px;font-size:15px;color:var(--muted-fg);line-height:1.7}
  .faq-item[data-open="1"] .faq-a{display:block}

  /* FULL-BLEED Edge-to-Edge Final CTA (Matches Minik Smiles Screenshot #2) */
  .cta-full{position:relative;padding:64px 0;background:linear-gradient(135deg,rgba(255,168,174,.22),rgba(148,220,255,.22),rgba(255,221,148,.22));text-align:center;overflow:hidden}
  .cta-full h2{font-size:clamp(32px,4.5vw,52px);font-weight:800;line-height:1.18;margin-bottom:16px}
  .cta-full h2 span{color:var(--primary)}
  .cta-full p{max-width:650px;margin:0 auto 30px;font-size:19px;color:var(--muted-fg)}
  .cta-full .btn-coral{height:auto;padding:18px 44px;font-size:19px;box-shadow:0 22px 42px -12px rgba(255,168,174,.85)}

  /* FULL MULTI-COLUMN FOOTER + GIANT WATERMARK (Matches Minik Smiles Screenshot #2 Right Side) */
  footer.site-footer{position:relative;background:var(--muted);padding:48px 0 24px;border-top:2px solid rgba(255,168,174,.22);overflow:hidden}
  .footer-watermark{position:absolute;bottom:-8px;left:0;right:0;display:flex;justify-content:center;pointer-events:none;font-family:'Fredoka','Poppins',sans-serif;font-size:clamp(54px,9vw,98px);font-weight:800;color:rgba(79,86,97,.07);letter-spacing:.04em;white-space:nowrap;user-select:none;z-index:1}
  .footer-cols{display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:32px;margin-bottom:32px;position:relative;z-index:2}
  .footer-col h3{font-size:18px;font-weight:800;margin-bottom:12px;color:var(--fg)}
  .footer-col ul{list-style:none;display:grid;gap:8px}
  .footer-col a{font-size:14px;color:var(--muted-fg);transition:color .2s}
  .footer-col a:hover{color:var(--primary)}
  .footer-addr{margin-top:16px;padding-top:16px;border-top:1px solid rgba(231,220,208,.7);font-size:14px;color:var(--muted-fg)}
  .news-form{display:flex;gap:8px;margin-top:12px}
  .news-form input{flex:1;min-width:0;height:44px;border-radius:10px;border:1px solid rgba(79,86,97,.3);background:rgba(255,247,238,.65);padding:0 14px;font-family:inherit;font-size:14px;color:var(--fg);outline:none}
  .news-form input:focus{border-color:var(--primary)}
  .news-form button{height:44px;padding:0 24px;border-radius:10px;border:0;background:var(--primary);color:var(--primary-fg);font:700 14px/1 inherit;cursor:pointer;transition:.2s}
  .news-form button:hover{background:#ff949c}
  .footer-bottom{position:relative;z-index:2;padding-top:26px;border-top:1px solid rgba(231,220,208,.85);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px}
  .socials{display:flex;align-items:center;gap:14px}
  .socials a{color:var(--fg);display:inline-flex;padding:4px;transition:color .2s}
  .socials a:hover{color:var(--primary)}
  .copy-txt{font-size:13.5px;font-weight:700;color:var(--muted-fg)}

  .reveal{opacity:0;transform:translateY(22px);transition:opacity .65s ease,transform .65s cubic-bezier(.16,1,.3,1)}
  .reveal.is-in{opacity:1;transform:none}
  @media(max-width:960px){.hero-grid,.why-grid,.footer-cols{grid-template-columns:1fr}.stats-grid,.srv-grid,.steps-grid,.facts-grid{grid-template-columns:repeat(2,1fr)}.why-list{grid-template-columns:1fr}.brand-panels{grid-template-columns:repeat(2,1fr)}.nav-links{display:none}}
  @media(max-width:560px){.stats-grid,.srv-grid,.steps-grid,.facts-grid{grid-template-columns:1fr}.rev-card{width:300px}}
</style>
</head>
<body>
  <div class="pastel-orbs" aria-hidden="true">
    <div class="orb orb1"></div>
    <div class="orb orb2"></div>
    <div class="orb orb3"></div>
    <div class="orb orb4"></div>
  </div>

  <!-- Navbar locked to LTR to keep Brand on Left and Buttons on Right matching original Minik Smiles -->
  <header class="nav" dir="ltr">
    <div class="nav-in">
      <a href="#top" class="logo-svg" aria-label="${esc(ctx.nameEN)}">
        <svg viewBox="0 0 210 56" width="168" height="44" xmlns="http://www.w3.org/2000/svg">
          <g font-family="'Fredoka','Poppins',sans-serif" font-weight="700" stroke="#475569" stroke-width="1.2" paint-order="stroke">
            <text x="4" y="25" font-size="22" fill="#ffa8ae" letter-spacing="1.5">${logoLine1}</text>
            <text x="4" y="48" font-size="22" fill="#94dcff" letter-spacing="1.5">${logoLine2}</text>
            <circle cx="176" cy="20" r="10" fill="#ffdd94" stroke="#475569" stroke-width="1.2"/>
            <path d="M172 20c1.5 2.5 6.5 2.5 8 0" fill="none" stroke="#475569" stroke-width="1.4" stroke-linecap="round"/>
            <circle cx="173" cy="17.5" r="1.1" fill="#475569" stroke="none"/>
            <circle cx="179" cy="17.5" r="1.1" fill="#475569" stroke="none"/>
            <path d="M193 11l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z" fill="#ffb3d7" stroke="none"/>
          </g>
        </svg>
      </a>

      <nav class="nav-links" dir="rtl">
        <a href="#services" data-i18n="nav1">الخدمات</a>
        <a href="#about" data-i18n="nav2">من نحن</a>
        <a href="#testimonials" data-i18n="nav3">الشهادات</a>
      </nav>

      <div class="nav-actions">
        <button type="button" class="btn-lang-pill" data-cycle-lang data-i18n="langToggle">English</button>
        <div class="lang-mini">
          <button type="button" data-lang-btn="ar" data-active="1">AR</button>
          <button type="button" data-lang-btn="en" data-active="0">EN</button>
          <button type="button" data-lang-btn="tr" data-active="0">TR</button>
        </div>
        <button type="button" data-open-booking class="btn-coral" data-i18n="cta">احجز الآن</button>
      </div>
    </div>
  </header>

  <main id="top">
    <section class="hero">
      <div class="container hero-grid">
        <div class="reveal is-in">
          <div class="hero-pill">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/></svg>
            <span data-i18n="badge"></span>
          </div>
          <h1><span class="pink" data-i18n="h1p1"></span> <span data-i18n="h1p2"></span> <span class="pink" data-i18n="h1p3"></span></h1>
          <p class="hero-sub" data-i18n="sub"></p>
          <div class="hero-btns">
            <button type="button" data-open-booking class="btn-coral">
              <span data-i18n="ctaHero"></span>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </button>
            <a href="#services" class="btn-outline-coral" data-i18n="cta2"></a>
          </div>
          <div class="fam-row">
            <div class="avatars">
              <div class="av" style="background:var(--primary)">👧</div>
              <div class="av" style="background:var(--secondary)">👦</div>
              <div class="av" style="background:var(--accent)">👶</div>
              <div class="av" style="background:var(--chart4)">🧒</div>
            </div>
            <div>
              <div style="font-weight:700;font-size:16px" data-i18n="famCount"></div>
              <div class="pink-stars">★★★★★</div>
            </div>
          </div>
        </div>

        <!-- Transparent Line-Art PNG/SVG Cartoon Mascot (Directly on Cream Background, NO Square Box) -->
        <div class="hero-mascot reveal is-in">
          <div class="mascot-glow1"></div>
          <div class="mascot-glow2"></div>
          <div class="mascot-svg-wrap">
            <svg viewBox="0 0 400 420" width="100%" height="auto" xmlns="http://www.w3.org/2000/svg" fill="none">
              <!-- Ground ellipse shadow -->
              <ellipse cx="220" cy="396" rx="115" ry="12" fill="rgba(17,22,31,0.08)"/>
              <line x1="88" y1="396" x2="352" y2="396" stroke="#11161f" stroke-width="2.5" stroke-linecap="round"/>

              <!-- Floating Cheerful Cartoon Tooth (Left Upper, Animated) -->
              <g class="floating-tooth">
                <path d="M58 108c0-24 18-38 35-38 9 0 15 6 19 10 4-4 10-10 19-10 17 0 35 14 35 38 0 18-9 30-13 44-4 14-5 35-14 35-8 0-12-18-27-18s-19 18-27 18c-9 0-10-21-14-35-4-14-13-26-13-44Z" fill="#fffbf6" stroke="#11161f" stroke-width="3.2" stroke-linejoin="round"/>
                <!-- Eyes & Big Smile on Floating Tooth -->
                <circle cx="96" cy="112" r="4" fill="#11161f"/>
                <circle cx="128" cy="112" r="4" fill="#11161f"/>
                <ellipse cx="86" cy="122" rx="6" ry="3.5" fill="#ffa8ae" opacity="0.7"/>
                <ellipse cx="138" cy="122" rx="6" ry="3.5" fill="#ffa8ae" opacity="0.7"/>
                <path d="M97 126c5 11 25 11 30 0" stroke="#11161f" stroke-width="3" stroke-linecap="round"/>
                <!-- Sparkle Lines Around Tooth -->
                <path d="M40 84l8 3M44 77v14M172 64l6 2M175 58v12M54 54l4 5" stroke="#11161f" stroke-width="2.2" stroke-linecap="round"/>
              </g>

              <!-- Cheerful Kid Dentist Character (Line Art + Subtle Cream Fill matching reference) -->
              <!-- Legs & Shoes -->
              <rect x="195" y="305" width="18" height="72" rx="6" fill="#11161f"/>
              <rect x="235" y="305" width="18" height="72" rx="6" fill="#11161f"/>
              <path d="M180 378c0-9 10-13 24-13h12v23h-36v-10Z" fill="#fffbf6" stroke="#11161f" stroke-width="3.2" stroke-linejoin="round"/>
              <path d="M235 365h12c14 0 24 4 24 13v10h-36v-23Z" fill="#fffbf6" stroke="#11161f" stroke-width="3.2" stroke-linejoin="round"/>

              <!-- Left Arm Pointing Up Toward Floating Tooth -->
              <path d="M178 228c-28-4-48-22-56-44-6-15 6-24 16-14 8 8 22 25 46 28" fill="#fffbf6" stroke="#11161f" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
              <!-- Right Arm Waving Happily -->
              <path d="M268 230c25 18 28 52 10 66-8 6-22-4-16-16 8-12 4-25-10-32" fill="#fffbf6" stroke="#11161f" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>

              <!-- Doctor Coat Body -->
              <path d="M174 218c4-14 14-20 48-20s44 6 48 20l14 96h-124l14-96Z" fill="#ffffff" stroke="#11161f" stroke-width="3.4" stroke-linejoin="round"/>
              <path d="M206 198l16 32 16-32" fill="#11161f"/>
              <path d="M222 230v84" stroke="#11161f" stroke-width="3"/>
              <!-- Coat Lapels & Pocket -->
              <path d="M196 202l16 26-10 12-12-30M248 202l-16 26 10 12 12-30" fill="#fffbf6" stroke="#11161f" stroke-width="2.6" stroke-linejoin="round"/>
              <rect x="236" y="256" width="24" height="22" rx="4" stroke="#11161f" stroke-width="2.5"/>

              <!-- Curly Fluffy Black Cartoon Hair -->
              <path d="M172 135c-18-8-22-36-4-49-6-18 14-38 35-32 14-18 44-16 56 4 22-4 40 16 32 36 16 14 10 42-12 45-6 12-22 16-34 8l-73-12Z" fill="#11161f"/>

              <!-- Head Circle -->
              <ellipse cx="222" cy="144" rx="52" ry="50" fill="#fff7ee" stroke="#11161f" stroke-width="3.4"/>
              <!-- Ears -->
              <circle cx="169" cy="148" r="10" fill="#fff7ee" stroke="#11161f" stroke-width="3"/>
              <circle cx="275" cy="148" r="10" fill="#fff7ee" stroke="#11161f" stroke-width="3"/>
              <!-- Big Joyful Cartoon Eyes -->
              <ellipse cx="204" cy="134" rx="13" ry="15" fill="#ffffff" stroke="#11161f" stroke-width="3"/>
              <ellipse cx="236" cy="134" rx="13" ry="15" fill="#ffffff" stroke="#11161f" stroke-width="3"/>
              <circle cx="201" cy="134" r="6" fill="#11161f"/>
              <circle cx="233" cy="134" r="6" fill="#11161f"/>
              <circle cx="199" cy="131" r="2.2" fill="#ffffff"/>
              <circle cx="231" cy="131" r="2.2" fill="#ffffff"/>
              <!-- Eyebrows & Rosy Cheeks & Big Open Laugh -->
              <path d="M192 114c6-5 16-5 22 0M226 114c6-5 16-5 22 0" stroke="#11161f" stroke-width="3" stroke-linecap="round"/>
              <path d="M194 156c10 26 46 26 56 0z" fill="#11161f" stroke="#11161f" stroke-width="2.6" stroke-linejoin="round"/>
              <path d="M204 170c9-6 27-6 36 0" fill="#ffa8ae"/>
            </svg>
          </div>
        </div>
      </div>
    </section>

    <section style="padding:0 0 24px">
      <div class="container">
        <div class="stats-grid">
          <div class="stat-card reveal"><div class="stat-ico">🤍</div><div class="stat-val" data-i18n="st1v"></div><div class="stat-lbl" data-i18n="st1l"></div></div>
          <div class="stat-card reveal"><div class="stat-ico">🏅</div><div class="stat-val" data-i18n="st2v"></div><div class="stat-lbl" data-i18n="st2l"></div></div>
          <div class="stat-card reveal"><div class="stat-ico">✅</div><div class="stat-val" data-i18n="st3v"></div><div class="stat-lbl" data-i18n="st3l"></div></div>
          <div class="stat-card reveal"><div class="stat-ico">⭐</div><div class="stat-val" data-i18n="st4v"></div><div class="stat-lbl" data-i18n="st4l"></div></div>
        </div>
      </div>
    </section>

    <section id="services" class="sec sec-muted">
      <div class="container">
        <div class="sec-head reveal">
          <h2 data-i18n="srvTitle"></h2>
          <p data-i18n="srvSub"></p>
        </div>
        <div class="srv-grid">
          <div class="srv-card reveal"><div class="srv-ico" style="background:rgba(255,168,174,.25)">🛡️</div><h3 data-i18n="s1t"></h3><p data-i18n="s1d"></p></div>
          <div class="srv-card reveal"><div class="srv-ico" style="background:rgba(148,220,255,.35)">✨</div><h3 data-i18n="s2t"></h3><p data-i18n="s2d"></p></div>
          <div class="srv-card reveal"><div class="srv-ico" style="background:rgba(255,221,148,.45)">🌟</div><h3 data-i18n="s3t"></h3><p data-i18n="s3d"></p></div>
          <div class="srv-card reveal"><div class="srv-ico" style="background:rgba(255,179,215,.35)">🪥</div><h3 data-i18n="s4t"></h3><p data-i18n="s4d"></p></div>
        </div>
      </div>
    </section>

    <section id="about" class="sec">
      <div class="container">
        <div class="why-grid">
          <div class="why-photo reveal">
            <img src="${clinicImg}" alt="${esc(ctx.nameAR)}" />
          </div>
          <div class="reveal">
            <h2 class="why-h"><span data-i18n="whyT1"></span> <span class="pink" data-i18n="whyT2"></span></h2>
            <p style="font-size:18px;color:var(--muted-fg)" data-i18n="whySub"></p>
            <div class="why-list">
              <div class="why-item"><span class="w-chk">✓</span><span data-i18n="w1"></span></div>
              <div class="why-item"><span class="w-chk">✓</span><span data-i18n="w2"></span></div>
              <div class="why-item"><span class="w-chk">✓</span><span data-i18n="w3"></span></div>
              <div class="why-item"><span class="w-chk">✓</span><span data-i18n="w4"></span></div>
              <div class="why-item"><span class="w-chk">✓</span><span data-i18n="w5"></span></div>
              <div class="why-item"><span class="w-chk">✓</span><span data-i18n="w6"></span></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="sec how-sec">
      <div class="container">
        <div class="sec-head reveal">
          <h2><span data-i18n="howT1"></span> <span class="pink" data-i18n="howT2"></span></h2>
          <p data-i18n="howSub"></p>
        </div>
        <div class="steps-grid">
          <div class="step-card reveal"><div class="step-num">1</div><h3 data-i18n="step1t"></h3><p data-i18n="step1d"></p></div>
          <div class="step-card reveal"><div class="step-num">2</div><h3 data-i18n="step2t"></h3><p data-i18n="step2d"></p></div>
          <div class="step-card reveal"><div class="step-num">3</div><h3 data-i18n="step3t"></h3><p data-i18n="step3d"></p></div>
          <div class="step-card reveal"><div class="step-num">4</div><h3 data-i18n="step4t"></h3><p data-i18n="step4d"></p></div>
        </div>

        <!-- Brand Showcase 4 Pastel Panels (Matches Minik Smiles Brand Panels Below Steps) -->
        <div class="brand-panels reveal">
          <div class="b-panel"><div class="em">🦷</div><h4 data-i18n="bp1t"></h4><small data-i18n="bp1s"></small></div>
          <div class="b-panel"><div class="em">🎨</div><h4 data-i18n="bp2t"></h4><small data-i18n="bp2s"></small></div>
          <div class="b-panel"><div class="em">✨</div><h4 data-i18n="bp3t"></h4><small data-i18n="bp3s"></small></div>
          <div class="b-panel"><div class="em">🌟</div><h4 data-i18n="bp4t"></h4><small data-i18n="bp4s"></small></div>
        </div>
      </div>
    </section>

    <section class="sec sec-muted">
      <div class="container">
        <div class="sec-head reveal">
          <h2><span data-i18n="funT1"></span> <span class="pink" data-i18n="funT2"></span></h2>
          <p data-i18n="funSub"></p>
        </div>
        <div class="facts-grid">
          <div class="fact reveal"><div class="fact-em">🦷</div><p data-i18n="f1"></p></div>
          <div class="fact reveal"><div class="fact-em">⏰</div><p data-i18n="f2"></p></div>
          <div class="fact reveal"><div class="fact-em">🍎</div><p data-i18n="f3"></p></div>
          <div class="fact reveal"><div class="fact-em">✨</div><p data-i18n="f4"></p></div>
        </div>
      </div>
    </section>

    <section id="testimonials" class="sec sec-muted" style="padding-top:16px">
      <div class="container">
        <div class="sec-head reveal">
          <h2><span data-i18n="revT1"></span> <span class="pink" data-i18n="revT2"></span></h2>
          <p data-i18n="revSub"></p>
        </div>
        <div class="rev-marquee">
          <div class="rev-track">
            <article class="rev-card"><div class="rev-top"><div class="rev-av">ف</div><div><strong data-i18n="r1n"></strong><div style="font-size:13px;color:var(--muted-fg)" data-i18n="r1r"></div></div></div><div class="rev-stars">★★★★★</div><q data-i18n="r1q"></q></article>
            <article class="rev-card"><div class="rev-top"><div class="rev-av">أ</div><div><strong data-i18n="r2n"></strong><div style="font-size:13px;color:var(--muted-fg)" data-i18n="r2r"></div></div></div><div class="rev-stars">★★★★★</div><q data-i18n="r2q"></q></article>
            <article class="rev-card"><div class="rev-top"><div class="rev-av">ن</div><div><strong data-i18n="r3n"></strong><div style="font-size:13px;color:var(--muted-fg)" data-i18n="r3r"></div></div></div><div class="rev-stars">★★★★★</div><q data-i18n="r3q"></q></article>
            <article class="rev-card"><div class="rev-top"><div class="rev-av">ل</div><div><strong data-i18n="r4n"></strong><div style="font-size:13px;color:var(--muted-fg)" data-i18n="r4r"></div></div></div><div class="rev-stars">★★★★★</div><q data-i18n="r4q"></q></article>
            <article class="rev-card" aria-hidden="true"><div class="rev-top"><div class="rev-av">ف</div><div><strong data-i18n="r1n"></strong><div style="font-size:13px;color:var(--muted-fg)" data-i18n="r1r"></div></div></div><div class="rev-stars">★★★★★</div><q data-i18n="r1q"></q></article>
            <article class="rev-card" aria-hidden="true"><div class="rev-top"><div class="rev-av">أ</div><div><strong data-i18n="r2n"></strong><div style="font-size:13px;color:var(--muted-fg)" data-i18n="r2r"></div></div></div><div class="rev-stars">★★★★★</div><q data-i18n="r2q"></q></article>
            <article class="rev-card" aria-hidden="true"><div class="rev-top"><div class="rev-av">ن</div><div><strong data-i18n="r3n"></strong><div style="font-size:13px;color:var(--muted-fg)" data-i18n="r3r"></div></div></div><div class="rev-stars">★★★★★</div><q data-i18n="r3q"></q></article>
            <article class="rev-card" aria-hidden="true"><div class="rev-top"><div class="rev-av">ل</div><div><strong data-i18n="r4n"></strong><div style="font-size:13px;color:var(--muted-fg)" data-i18n="r4r"></div></div></div><div class="rev-stars">★★★★★</div><q data-i18n="r4q"></q></article>
          </div>
        </div>
      </div>
    </section>

    <section id="faq" class="sec">
      <div class="container">
        <div class="sec-head reveal">
          <h2><span data-i18n="faqT1"></span> <span class="pink" data-i18n="faqT2"></span></h2>
          <p data-i18n="faqSub"></p>
        </div>
        <div class="faq-list">
          <div class="faq-item reveal" data-faq-item data-open="1">
            <button type="button" class="faq-q" data-faq-btn><span data-i18n="q1"></span><span class="faq-plus">+</span></button>
            <div class="faq-a" data-i18n="a1"></div>
          </div>
          <div class="faq-item reveal" data-faq-item data-open="0">
            <button type="button" class="faq-q" data-faq-btn><span data-i18n="q2"></span><span class="faq-plus">+</span></button>
            <div class="faq-a" data-i18n="a2"></div>
          </div>
          <div class="faq-item reveal" data-faq-item data-open="0">
            <button type="button" class="faq-q" data-faq-btn><span data-i18n="q3"></span><span class="faq-plus">+</span></button>
            <div class="faq-a" data-i18n="a3"></div>
          </div>
          <div class="faq-item reveal" data-faq-item data-open="0">
            <button type="button" class="faq-q" data-faq-btn><span data-i18n="q4"></span><span class="faq-plus">+</span></button>
            <div class="faq-a" data-i18n="a4"></div>
          </div>
        </div>
      </div>
    </section>

    <!-- FULL-BLEED Edge-to-Edge CTA Banner matching Minik Smiles Screenshot #2 -->
    <section class="cta-full">
      <div class="container reveal">
        <h2><span data-i18n="ctaT1"></span> <span class="pink" data-i18n="ctaT2"></span></h2>
        <p data-i18n="ctaSub"></p>
        <button type="button" data-open-booking class="btn-coral">
          <span data-i18n="ctaBtn"></span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </button>
      </div>
    </section>
  </main>

  <!-- Multi-Column Footer + Watermark + Socials + SitePilot Copyright -->
  <footer class="site-footer">
    <div class="footer-watermark" aria-hidden="true">${logoLine1} ${logoLine2}</div>
    <div class="container">
      <div class="footer-cols">
        <div class="footer-col">
          <h3 data-i18n="fCol1"></h3>
          <ul>
            <li><a href="#services" data-i18n="fL1a"></a></li>
            <li><a href="#services" data-i18n="fL1b"></a></li>
            <li><a href="#services" data-i18n="fL1c"></a></li>
            <li><a href="#services" data-i18n="fL1d"></a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3 data-i18n="fCol2"></h3>
          <ul>
            <li><a href="#book-visit" data-open-booking data-i18n="fL2a"></a></li>
            <li><a href="#about" data-i18n="fL2b"></a></li>
            <li><a href="#services" data-i18n="fL2c"></a></li>
            <li><a href="#testimonials" data-i18n="fL2d"></a></li>
          </ul>
          <div class="footer-addr" data-i18n="fAddr"></div>
        </div>
        <div class="footer-col">
          <h3 data-i18n="fCol3"></h3>
          <p style="font-size:14px;color:var(--muted-fg)" data-i18n="fSubDesc"></p>
          <form id="footer-news-form" class="news-form">
            <input type="email" required placeholder="${esc(i18n.ar.fEmailPh)}" />
            <button type="submit" data-i18n="fSubBtn"></button>
          </form>
          <p id="footer-news-ok" style="display:none;margin-top:8px;font-size:12.5px;font-weight:700;color:#059669" data-i18n="fSubOk"></p>
        </div>
      </div>

      <div class="footer-bottom">
        <p class="copy-txt" data-i18n="copy"></p>
        <div class="socials">
          <a href="#footer-news-form" aria-label="Instagram"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg></a>
          <a href="#footer-news-form" aria-label="LinkedIn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg></a>
          <a href="#footer-news-form" aria-label="Twitter"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg></a>
          <a href="#footer-news-form" aria-label="YouTube"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/></svg></a>
        </div>
      </div>
    </div>
  </footer>

  <!-- Native Pediatric Visit Booking Modal -->
  <div id="minikBookingModal" style="position:fixed;inset:0;z-index:99;background:rgba(17,22,31,.55);backdrop-filter:blur(5px);display:none;align-items:center;justify-content:center;padding:20px">
    <div style="width:min(490px,100%);background:#fffbf6;border:2px solid #ffa8ae;border-radius:26px;padding:30px;box-shadow:0 28px 60px rgba(17,22,31,.22)">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px">
        <h3 style="font-size:21px;font-weight:900;color:#11161f" data-i18n="ctaHero">احجز زيارتك</h3>
        <button type="button" id="closeMinikModal" style="width:34px;height:34px;border-radius:999px;border:0;background:#f3ede7;font-size:18px;cursor:pointer">×</button>
      </div>
      <form id="minikBookingForm" style="display:flex;flex-direction:column;gap:12px">
        <input type="text" required placeholder="اسم ولي الأمر / Parent Name" style="padding:12px 15px;border-radius:14px;border:1.5px solid #e7dcd0;background:#fff;font-family:inherit;font-size:14px" />
        <input type="text" required placeholder="اسم الطفل وعمره / Child Name & Age" style="padding:12px 15px;border-radius:14px;border:1.5px solid #e7dcd0;background:#fff;font-family:inherit;font-size:14px" />
        <select style="padding:12px 15px;border-radius:14px;border:1.5px solid #e7dcd0;background:#fff;font-family:inherit;font-size:14px">
          <option data-i18n="s1t">الرعاية الوقائية</option>
          <option data-i18n="s2t">العلاجات اللطيفة</option>
          <option data-i18n="s3t">الرعاية الطارئة</option>
          <option data-i18n="s4t">التعليم والنصائح</option>
        </select>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <input type="date" required style="padding:12px 14px;border-radius:14px;border:1.5px solid #e7dcd0;background:#fff;font-family:inherit;font-size:14px" />
          <input type="tel" required placeholder="رقم الهاتف / Phone" style="padding:12px 14px;border-radius:14px;border:1.5px solid #e7dcd0;background:#fff;font-family:inherit;font-size:14px" />
        </div>
        <button type="submit" class="btn-coral" style="width:100%;justify-content:center;border:0;cursor:pointer;margin-top:4px" data-i18n="cta">احجز الآن</button>
        <div id="minikBookingOk" style="display:none;padding:12px 14px;border-radius:14px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13.5px;font-weight:700;text-align:center"></div>
      </form>
    </div>
  </div>
  ${sharedRuntimeScript(JSON.stringify(i18n))}
  ${extraScript}
  <script>
  (function(){
    var m = document.getElementById('minikBookingModal');
    var ok = document.getElementById('minikBookingOk');
    document.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('[data-open-booking]') : null;
      if(b){ e.preventDefault(); ok.style.display='none'; m.style.display='flex'; }
    });
    document.getElementById('closeMinikModal').onclick = function(){ m.style.display='none'; };
    m.onclick = function(e){ if(e.target === m) m.style.display='none'; };
    document.getElementById('minikBookingForm').onsubmit = function(e){
      e.preventDefault();
      var ref = 'BS-' + Math.floor(1000 + Math.random()*8999);
      var l = document.documentElement.lang || 'ar';
      ok.textContent = (l==='ar' ? 'تم تأكيد موعد طفلك بنجاح! رقم الحجز: ' : l==='tr' ? 'Randevunuz onaylandı! Kod: ' : 'Visit booked! Reference: ') + ref;
      ok.style.display = 'block';
      this.reset();
    };
  })();
  </script>
</body>
</html>`;
}

/**
 * 2. EXECUTIVE B2B ADVISORY (100% Faithful to amiris.vercel.app)
 * Exact Extracted Palette: Pitch Black (#000000), Card Surface (#0b0b0e), Signature Amber Gold (#febb49 / #feb433), Platinum White (#f8fafc)
 */
export function buildExecutiveAdvisoryHtml(ctx: SignatureSiteContext): string {
  const i18n = {
    ar: {
      brand: ctx.nameAR,
      ann: 'شراكات استراتيجية محدودة للربع القادم — قدّم بطلب الانضمام الآن ↗',
      nav1: 'القدرات', nav2: 'النتائج', nav3: 'البرامج', nav4: 'آراء العملاء', cta: 'تقديم طلب',
      tag: 'الاستشارات التنفيذية خلف أكثر العلامات ربحية',
      h1a: 'الاستشارات التي تقف خلف',
      h1b: 'أكثر العلامات التجارية ربحية',
      sub: 'نرافق المؤسسين ومجالس الإدارة لبناء أنظمة نمو متكاملة، وتوسيع الحصة السوقية، وتحويل الخبرة التشغيلية إلى أصول قابلة للتوسع والربحية المستدامة.',
      cta2: 'استكشف الركائز',
      m1: 'نمو الإيرادات المباشرة', m2: 'الاستشارات التنفيذية 1:1', m3: 'مجالس النخبة الخاصة', m4: 'الترخيص الاستراتيجي IP',
      k1: '$15.5M', k1l: 'متوسط العائد المضاف للشركاء',
      k2: '5.7B', k2l: 'إجمالي الانطباعات والوصول الرقمي',
      k3: '68.5%', k3l: 'متوسط نمو التحويل والمبيعات',
      k4: '87.3%', k4l: 'نسبة احتفاظ الشركاء والعملاء',
      numEyebrow: 'الأرقام لا تكذب', numTitle: 'نتائج موثقة عبر كبرى العلامات والأسواق',
      s1v: '$8.6M', s1l: 'متوسط الإيراد السنوي للمحفظة',
      s2v: '+50', s2l: 'قائد أعمال ومؤسس في الشبكة',
      s3v: '100%', s3l: 'نمو عضوي ومنظومات تشغيلية',
      s4v: '12+', s4l: 'سوقاً إقليمياً وعالمياً',
      pilEyebrow: 'ثلاث ركائز للنمو', pilTitle: 'مسارات عمل مصممة للقادة والشركات الناضجة',
      p1t: 'الاستشارات التنفيذية 1:1', p1d: 'توجيه استراتيجي مباشر للمؤسسين لتسريع القرارات الحساسة، إعادة تسعير العروض، ومضاعفة هامش الربح.',
      p2t: 'مجالس العقول الخاصة', p2d: 'غرف عمليات مغلقة تجمع نخبة الرؤساء التنفيذيين لتبادل الحلول العملية والصفقات النوعية.',
      p3t: 'الترخيص الاستراتيجي والملكية الفكرية', p3d: 'تحويل منهجيات الشركة إلى أصول تشغيلية قابلة للنسخ والترخيص في أسواق متعددة.',
      eliteEyebrow: 'حيث يذهب الأفضل ليصبحوا أفضل', eliteTitle: 'بيئة تنفيذية بلا ضجيج — معايير نخبة فقط',
      e1t: '+50 قائد صف أول', e1d: 'انتقاء دقيق للشركاء يضمن جودة الغرفة وسرعة تبادل الخبرات.',
      e2t: 'نمو 100% مستدام', e2d: 'أنظمة اكتساب واحتفاظ مبنية على اقتصاديات وحدة حقيقية بعيداً عن التضخيم الوهمي.',
      e3t: 'ملكية تشغيلية متكاملة', e3d: 'مستندات، أطر قياس، وهياكل جاهزة للتنفيذ الفوري داخل فريقك.',
      revEyebrow: 'ماذا يقول شركاؤنا', revTitle: 'شهادات قيادات صنعت الفارق في أسواقها',
      r1: '«خلال 90 يوماً فقط تضاعف صافي هامش الربح بعد إعادة هيكلة باقات التسعير ومسار الإغلاق.»', r1a: 'طارق المنصور — الرئيس التنفيذي لمجموعة تجارية',
      r2: '«الدخول في منظومة العمل الفردي منحنا وضوحاً كاملاً في التوسع إلى 3 أسواق جديدة بثقة.»', r2a: 'نورا العلي — مؤسسة علامة تجزئة إقليمية',
      r3: '«أدق جلسات تنفيذية حضرتها؛ كل اجتماع ينتهي بقرارات قابلة للقياس في نفس الأسبوع.»', r3a: 'كريم حداد — شريك مؤسس في قطاع التقنية',
      ctaTitle: 'هل أنت مستعد لقيادة المرحلة القادمة؟',
      ctaSub: 'قدّم طلبك لحجز جلسة تقييم استراتيجية سرية مع فريق الشركاء التنفيذيين.',
      fCol1: 'الركائز', fCol2: 'الشركة', fCol3: 'تواصل',
      copy: `© ${new Date().getFullYear()} ${ctx.nameAR}. تم التطوير بواسطة SitePilot`,
    },
    en: {
      brand: ctx.nameEN,
      ann: 'Q2 Advisory Allocation Open — Private Executive Applications ↗',
      nav1: 'Capabilities', nav2: 'Impact', nav3: 'Pillars', nav4: 'Testimonials', cta: 'Apply Now',
      tag: 'THE ADVISORY BEHIND THE MOST PROFITABLE BRANDS',
      h1a: 'The Advisory Behind the',
      h1b: 'Most Profitable Brands',
      sub: 'We partner directly with founders and executive boards to engineer predictable revenue systems, high-margin offers, and scalable operational IP.',
      cta2: 'Explore Pillars',
      m1: 'DIRECT REVENUE SCALE', m2: '1:1 EXECUTIVE ADVISORY', m3: 'PRIVATE MASTERMINDS', m4: 'STRATEGIC LICENSING IP',
      k1: '$15.5M', k1l: 'Tracked Partner Revenue Uplift',
      k2: '5.7B', k2l: 'Cumulative Organic Impressions',
      k3: '68.5%', k3l: 'Conversion Velocity Gain',
      k4: '87.3%', k4l: 'Multi-Year Partner Retention',
      numEyebrow: 'THE NUMBERS DON’T LIE', numTitle: 'Audited Performance Across High-Growth Portfolios',
      s1v: '$8.6M', s1l: 'Average Portfolio Run-Rate',
      s2v: '50+', s2l: 'Vetted A-Player Founders',
      s3v: '100%', s3l: 'Organic & Operational Leverage',
      s4v: '12+', s4l: 'Global Operating Markets',
      pilEyebrow: 'CORE ENGAGEMENT MODELS', pilTitle: 'Three Pillars Built for Category Leaders',
      p1t: '1:1 Executive Advisory', p1d: 'Private boardroom counsel on pricing architecture, leadership leverage, and net-margin expansion.',
      p2t: 'Private Masterminds', p2d: 'Closed-door rooms uniting vetted founders to share verified playbooks and asymmetric opportunities.',
      p3t: 'Strategic Licensing', p3d: 'Productize your company methodology into repeatable, licensable IP across global regions.',
      eliteEyebrow: 'WHERE THE BEST GO TO GET EVEN BETTER', eliteTitle: 'Zero Noise. High-Signal Execution Only.',
      e1t: '50+ A-Player Founders', e1d: 'Curated cohort calibration ensuring every conversation moves the needle.',
      e2t: '100% Organic Leverage', e2d: 'Compounding distribution systems rooted in brand authority and unit economics.',
      e3t: 'Operational IP Vault', e3d: 'Ready-to-deploy scorecards, hiring matrices, and executive operating rhythms.',
      revEyebrow: 'WHAT OUR CLIENTS ARE SAYING', revTitle: 'Trusted by Operators Who Demand Outcomes',
      r1: '“Within 90 days we restructured our core offer and doubled net profitability without adding headcount.”', r1a: 'Tariq Al-Mansoor — Managing Partner',
      r2: '“The 1:1 advisory clarity helped us expand seamlessly into three regional markets ahead of schedule.”', r2a: 'Noura Al-Ali — Consumer Brand Founder',
      r3: '“Sharpest strategic room I have stepped into. Every session converts directly into weekly execution.”', r3a: 'Karim Haddad — Enterprise SaaS Co-Founder',
      ctaTitle: 'Ready to Join the Inner Circle?',
      ctaSub: 'Submit a confidential brief to evaluate fit with our senior managing partners.',
      fCol1: 'Pillars', fCol2: 'Practice', fCol3: 'Connect',
      copy: `© ${new Date().getFullYear()} ${ctx.nameEN}. Powered by SitePilot`,
    },
    tr: {
      brand: ctx.nameTR,
      ann: 'Yeni Dönem Stratejik Danışmanlık Başvuruları Açık ↗',
      nav1: 'Uzmanlık', nav2: 'Rakamlar', nav3: 'Sütunlar', nav4: 'Referanslar', cta: 'Başvuru Yap',
      tag: 'EN KÂRLI MARKALARIN ARKASINDAKİ DANIŞMANLIK',
      h1a: 'En Kârlı Markaların Arkasındaki',
      h1b: 'Stratejik Danışmanlık',
      sub: 'Kurucular ve yönetim kurullarıyla çalışarak öngörülebilir gelir sistemleri, yüksek kârlı teklifler ve ölçeklenebilir operasyonel varlıklar inşa ediyoruz.',
      cta2: 'Sütunları İncele',
      m1: 'DOĞRUDAN GELİR BÜYÜMESİ', m2: '1:1 YÖNETİCİ DANIŞMANLIĞI', m3: 'ÖZEL LİDERLİK MASALARI', m4: 'STRATEJİK LİSANSLAMA',
      k1: '$15.5M', k1l: 'İzlenen İş Ortağı Gelir Artışı',
      k2: '5.7B', k2l: 'Toplam Organik Erişim',
      k3: '%68.5', k3l: 'Dönüşüm Hızı Artışı',
      k4: '%87.3', k4l: 'Uzun Vadeli Bağlılık Oranı',
      numEyebrow: 'RAKAMLAR YALAN SÖYLEMEZ', numTitle: 'Yüksek Büyümeli Portföylerde Kanıtlanmış Etki',
      s1v: '$8.6M', s1l: 'Ortalama Portföy Hacmi',
      s2v: '50+', s2l: 'Seçkin A-Player Kurucu',
      s3v: '%100', s3l: 'Organik Operasyonel Kaldıraç',
      s4v: '12+', s4l: 'Aktif Uluslararası Pazar',
      pilEyebrow: 'ÇALIŞMA MODELLERİMİZ', pilTitle: 'Sektör Liderleri İçin Üç Temel Sütun',
      p1t: '1:1 Yönetici Danışmanlığı', p1d: 'Fiyatlama mimarisi, organizasyon verimliliği ve net kâr marjı artışı için birebir rehberlik.',
      p2t: 'Özel Mastermind Masaları', p2d: 'Doğrulanmış stratejileri ve fırsatları paylaşan seçkin kuruculardan oluşan kapalı ağ.',
      p3t: 'Stratejik Lisanslama', p3d: 'Kurumsal metodolojinizi farklı pazarlarda lisanslanabilir fikri mülkiyete dönüştürün.',
      eliteEyebrow: 'EN İYİLERİN DAHA DA İYİYE GİTTİĞİ YER', eliteTitle: 'Gürültü Yok. Sadece Yüksek Etki.',
      e1t: '50+ Üst Düzey Kurucu', e1d: 'Her görüşmenin somut değer ürettiği seçkin bir lider ağı.',
      e2t: '%100 Organik Büyüme', e2d: 'Birim ekonomisine dayalı kalıcı pazar otoritesi sistemleri.',
      e3t: 'Operasyonel IP Kütüphanesi', e3d: 'Ekibinizin hemen uygulayabileceği hazır şablonlar ve KPI sistemleri.',
      revEyebrow: 'MÜŞTERİLERİMİZ NE DİYOR', revTitle: 'Somut Sonuç Bekleyen Liderlerin Tercihi',
      r1: '«90 gün içinde ana teklifimizi yeniden yapılandırıp ek personel almadan net kârlılığı ikiye katladık.»', r1a: 'Tarık Mansur — Yönetici Ortak',
      r2: '«1:1 danışmanlık netliği sayesinde üç bölgesel pazara planlanandan erken açıldık.»', r2a: 'Nura Ali — Marka Kurucusu',
      r3: '«Katıldığım en keskin strateji odası; her oturum aynı hafta icraata dönüşüyor.»', r3a: 'Kerim Haddad — SaaS Kurucu Ortağı',
      ctaTitle: 'Bir Sonraki Aşamaya Hazır mısınız?',
      ctaSub: 'Kıdemli ortaklarımızla gizlilik esaslı ön değerlendirme görüşmesi için başvurun.',
      fCol1: 'Sütunlar', fCol2: 'Kurumsal', fCol3: 'İletişim',
      copy: `© ${new Date().getFullYear()} ${ctx.nameTR}. SitePilot tarafından geliştirildi`,
    },
  };

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(ctx.nameAR)}</title>
<link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@400;600;700;800&family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  :root{--bg:#000000;--surf:#0b0b0e;--surf2:#121217;--gold:#febb49;--gold2:#feb433;--ink:#f8fafc;--muted:#9ca3af;--line:rgba(255,255,255,.1)}
  html{scroll-behavior:smooth}
  body{font-family:'Alexandria','Inter',sans-serif;background:var(--bg);color:var(--ink);line-height:1.6;overflow-x:hidden}
  a{text-decoration:none;color:inherit}
  .container{max-width:1200px;margin:0 auto;padding:0 22px}
  /* Top Amber Strip (AMIRIS exact) */
  .ann-bar{background:linear-gradient(90deg,#feb433,#febb49,#feb433);color:#000;text-align:center;font-size:12px;font-weight:800;padding:8px 14px;letter-spacing:.02em}
  header{position:sticky;top:0;z-index:50;background:rgba(0,0,0,.88);backdrop-filter:blur(16px);border-bottom:1px solid var(--line)}
  .nav{height:72px;display:flex;align-items:center;justify-content:space-between;gap:16px}
  .brand{font-size:17px;font-weight:900;letter-spacing:.05em;display:flex;align-items:center;gap:10px}
  .brand-mark{width:30px;height:30px;border-radius:8px;background:var(--gold);color:#000;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900}
  .links{display:flex;gap:28px;font-size:13px;color:var(--muted);font-weight:600}
  .links a:hover{color:var(--gold)}
  .actions{display:flex;align-items:center;gap:10px}
  .langs{display:flex;border:1px solid rgba(254,187,73,.3);border-radius:8px;overflow:hidden}
  .langs button{border:0;background:transparent;color:var(--muted);padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit}
  .langs button[data-active="1"]{background:var(--gold);color:#000}
  .btn-gold{padding:11px 22px;background:linear-gradient(135deg,var(--gold),var(--gold2));color:#000;border-radius:8px;font-size:13px;font-weight:800;display:inline-flex;align-items:center;gap:8px;transition:transform .2s,box-shadow .2s;box-shadow:0 8px 26px -10px rgba(254,187,73,.55)}
  .btn-gold:hover{transform:translateY(-2px);box-shadow:0 14px 32px -10px rgba(254,187,73,.75)}
  .btn-o{padding:11px 22px;border:1px solid rgba(255,255,255,.2);color:#fff;border-radius:8px;font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:8px;transition:.2s}
  .btn-o:hover{border-color:var(--gold);color:var(--gold)}
  /* Hero Split + Live Bento Chart */
  .hero{padding:64px 0 72px;position:relative;background:radial-gradient(ellipse 60% 45% at 75% 15%,rgba(254,187,73,.14),transparent 65%),radial-gradient(ellipse 50% 45% at 20% 80%,rgba(254,180,51,.08),transparent 65%)}
  .hero-grid{display:grid;grid-template-columns:1.08fr .92fr;gap:40px;align-items:center}
  .eyebrow{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border:1px solid rgba(254,187,73,.35);background:rgba(254,187,73,.08);border-radius:999px;font-size:11.5px;letter-spacing:.08em;color:var(--gold);margin-bottom:20px;font-weight:800}
  .hero h1{font-size:clamp(32px,4.5vw,56px);font-weight:900;line-height:1.12;letter-spacing:-.02em;margin-bottom:18px}
  .hero h1 .gtext{display:block;background:linear-gradient(90deg,#febb49,#ffe2a8);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
  .hero p{font-size:15.5px;color:var(--muted);max-width:540px;margin-bottom:28px}
  .hero-btns{display:flex;flex-wrap:wrap;gap:12px}
  /* Floating Revenue Bento Panel */
  .bento-hero{background:var(--surf);border:1px solid rgba(254,187,73,.28);border-radius:20px;padding:22px;box-shadow:0 30px 70px -25px rgba(254,187,73,.22)}
  .bento-top{display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid var(--line);margin-bottom:16px}
  .bento-badge{font-size:11px;font-weight:800;color:var(--gold);background:rgba(254,187,73,.12);padding:4px 10px;border-radius:999px}
  .bento-img{border-radius:12px;overflow:hidden;aspect-ratio:16/8;margin-bottom:16px;position:relative;border:1px solid var(--line)}
  .bento-img img{width:100%;height:100%;object-fit:cover;opacity:.82;animation:kb 20s ease-in-out infinite}
  @keyframes kb{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
  .bento-kpis{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
  .bk{background:var(--surf2);border:1px solid var(--line);border-radius:12px;padding:14px}
  .bk strong{display:block;font-size:24px;font-weight:900;color:var(--gold);line-height:1.1}
  .bk span{font-size:11.5px;color:var(--muted)}
  /* Marquee */
  .marquee-wrap{border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:16px 0;overflow:hidden;background:var(--surf)}
  .marquee-track{display:flex;width:max-content;gap:40px;animation:mq 24s linear infinite;font-size:12.5px;font-weight:800;color:#e5e7eb;letter-spacing:.08em}
  [dir="rtl"] .marquee-track{animation-name:mqR}
  @keyframes mq{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
  @keyframes mqR{0%{transform:translateX(0)}100%{transform:translateX(50%)}}
  section{padding:76px 0}
  .sec-head{margin-bottom:40px;max-width:680px}
  .sec-head h2{font-size:clamp(26px,3.4vw,42px);font-weight:900;line-height:1.18}
  /* Numbers Don't Lie 4-Card Bento */
  .num-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
  .num-card{background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:28px 22px;transition:transform .25s,border-color .25s}
  .num-card:hover{transform:translateY(-4px);border-color:rgba(254,187,73,.5)}
  .num-val{font-size:clamp(32px,3.8vw,44px);font-weight:900;color:var(--gold);line-height:1.1;margin-bottom:6px}
  .num-lbl{font-size:13.5px;color:var(--muted)}
  /* 3 Pillars */
  .pil-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
  .pil{background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:30px 26px;position:relative;transition:.25s}
  .pil:hover{border-color:var(--gold);transform:translateY(-4px)}
  .pil-num{display:inline-flex;padding:4px 10px;border-radius:6px;background:rgba(254,187,73,.14);color:var(--gold);font-family:monospace;font-weight:800;font-size:12px;margin-bottom:16px}
  .pil h3{font-size:20px;font-weight:800;margin-bottom:10px}
  .pil p{font-size:14px;color:var(--muted)}
  /* Elite 3 Rows */
  .elite-box{background:var(--surf);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
  .elite-row{display:grid;grid-template-columns:64px 280px 1fr;gap:20px;align-items:center;padding:26px 12px;border-bottom:1px solid var(--line);transition:.25s}
  .elite-row:last-child{border-bottom:0}
  .elite-row:hover{background:rgba(254,187,73,.04);padding-inline-start:22px}
  .elite-idx{font-family:monospace;color:var(--gold);font-weight:800}
  .elite-row h3{font-size:18px;font-weight:800}
  .elite-row p{font-size:14px;color:var(--muted)}
  /* Testimonials */
  .revs{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
  .rev{background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:26px}
  .stars{color:var(--gold);margin-bottom:12px;letter-spacing:2px}
  .rev p{font-size:14px;color:#e5e7eb;margin-bottom:14px}
  .rev small{color:var(--gold);font-weight:700;font-size:12px}
  /* CTA & 4-Col Footer */
  .cta-box{border:1px solid rgba(254,187,73,.35);border-radius:22px;padding:60px 28px;text-align:center;background:radial-gradient(ellipse 75% 75% at 50% 0%,rgba(254,187,73,.14),var(--surf) 75%)}
  .cta-box h2{font-size:clamp(26px,3.6vw,42px);font-weight:900;margin-bottom:12px}
  .cta-box p{color:var(--muted);max-width:540px;margin:0 auto 26px}
  footer{padding:52px 0 30px;border-top:1px solid var(--line);background:#050507}
  .f-grid{display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:28px;padding-bottom:32px;border-bottom:1px solid var(--line)}
  .f-grid h4{font-size:12px;color:var(--gold);letter-spacing:.1em;text-transform:uppercase;margin-bottom:12px}
  .f-grid a,.f-grid span{display:block;font-size:13px;color:var(--muted);margin-bottom:8px}
  .f-grid a:hover{color:#fff}
  .f-bot{padding-top:22px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted)}
  .reveal{opacity:0;transform:translateY(20px);transition:opacity .65s ease,transform .65s cubic-bezier(.16,1,.3,1)}
  .reveal.is-in{opacity:1;transform:none}
  @media(max-width:920px){.hero-grid,.num-grid,.pil-grid,.revs,.f-grid{grid-template-columns:1fr}.elite-row{grid-template-columns:1fr;gap:8px}.links{display:none}}
</style>
</head>
<body>
  <div class="ann-bar"><button type="button" data-open-apply style="background:none;border:0;color:inherit;font:inherit;cursor:pointer" data-i18n="ann"></button></div>
  <header>
    <div class="container nav">
      <a href="#top" class="brand"><span class="brand-mark">A</span><span data-i18n="brand">${esc(ctx.nameAR)}</span></a>
      <nav class="links">
        <a href="#numbers" data-i18n="nav2"></a>
        <a href="#pillars" data-i18n="nav3"></a>
        <a href="#elite" data-i18n="nav1"></a>
        <a href="#reviews" data-i18n="nav4"></a>
      </nav>
      <div class="actions">
        <div class="langs">
          <button data-lang-btn="ar" data-active="1">AR</button>
          <button data-lang-btn="tr">TR</button>
          <button data-lang-btn="en">EN</button>
        </div>
        <button type="button" data-open-apply class="btn-gold" style="border:0;cursor:pointer;font-family:inherit" data-i18n="cta"></button>
      </div>
    </div>
  </header>

  <main id="top">
    <section class="hero">
      <div class="container hero-grid">
        <div class="reveal is-in">
          <span class="eyebrow" data-i18n="tag"></span>
          <h1><span data-i18n="h1a"></span><span class="gtext" data-i18n="h1b"></span></h1>
          <p data-i18n="sub"></p>
          <div class="hero-btns">
            <button type="button" data-open-apply class="btn-gold" style="border:0;cursor:pointer;font-family:inherit" data-i18n="cta"></button>
            <a href="#pillars" class="btn-o" data-i18n="cta2"></a>
          </div>
        </div>
        <div class="bento-hero reveal is-in">
          <div class="bento-top"><strong style="font-size:13px" data-i18n="brand"></strong><span class="bento-badge">LIVE METRICS</span></div>
          <div class="bento-img"><img src="${esc(ctx.coverImage)}" alt="${esc(ctx.nameAR)}" /></div>
          <div class="bento-kpis">
            <div class="bk"><strong data-i18n="k1"></strong><span data-i18n="k1l"></span></div>
            <div class="bk"><strong data-i18n="k2"></strong><span data-i18n="k2l"></span></div>
            <div class="bk"><strong data-i18n="k3"></strong><span data-i18n="k3l"></span></div>
            <div class="bk"><strong data-i18n="k4"></strong><span data-i18n="k4l"></span></div>
          </div>
        </div>
      </div>
    </section>

    <div class="marquee-wrap">
      <div class="marquee-track">
        <span data-i18n="m1"></span><span style="color:var(--gold)">◆</span><span data-i18n="m2"></span><span style="color:var(--gold)">◆</span><span data-i18n="m3"></span><span style="color:var(--gold)">◆</span><span data-i18n="m4"></span><span style="color:var(--gold)">◆</span>
        <span data-i18n="m1"></span><span style="color:var(--gold)">◆</span><span data-i18n="m2"></span><span style="color:var(--gold)">◆</span><span data-i18n="m3"></span><span style="color:var(--gold)">◆</span><span data-i18n="m4"></span><span style="color:var(--gold)">◆</span>
      </div>
    </div>

    <section id="numbers">
      <div class="container">
        <div class="sec-head reveal"><span class="eyebrow" data-i18n="numEyebrow"></span><h2 data-i18n="numTitle"></h2></div>
        <div class="num-grid">
          <div class="num-card reveal"><div class="num-val" data-i18n="s1v"></div><div class="num-lbl" data-i18n="s1l"></div></div>
          <div class="num-card reveal"><div class="num-val" data-i18n="s2v"></div><div class="num-lbl" data-i18n="s2l"></div></div>
          <div class="num-card reveal"><div class="num-val" data-i18n="s3v"></div><div class="num-lbl" data-i18n="s3l"></div></div>
          <div class="num-card reveal"><div class="num-val" data-i18n="s4v"></div><div class="num-lbl" data-i18n="s4l"></div></div>
        </div>
      </div>
    </section>

    <section id="pillars" style="padding-top:16px">
      <div class="container">
        <div class="sec-head reveal"><span class="eyebrow" data-i18n="pilEyebrow"></span><h2 data-i18n="pilTitle"></h2></div>
        <div class="pil-grid">
          <article class="pil reveal"><span class="pil-num">PILLAR 01</span><h3 data-i18n="p1t"></h3><p data-i18n="p1d"></p></article>
          <article class="pil reveal"><span class="pil-num">PILLAR 02</span><h3 data-i18n="p2t"></h3><p data-i18n="p2d"></p></article>
          <article class="pil reveal"><span class="pil-num">PILLAR 03</span><h3 data-i18n="p3t"></h3><p data-i18n="p3d"></p></article>
        </div>
      </div>
    </section>

    <section id="elite" class="elite-box">
      <div class="container">
        <div class="sec-head reveal"><span class="eyebrow" data-i18n="eliteEyebrow"></span><h2 data-i18n="eliteTitle"></h2></div>
        <div class="elite-row reveal"><span class="elite-idx">01</span><h3 data-i18n="e1t"></h3><p data-i18n="e1d"></p></div>
        <div class="elite-row reveal"><span class="elite-idx">02</span><h3 data-i18n="e2t"></h3><p data-i18n="e2d"></p></div>
        <div class="elite-row reveal"><span class="elite-idx">03</span><h3 data-i18n="e3t"></h3><p data-i18n="e3d"></p></div>
      </div>
    </section>

    <section id="reviews">
      <div class="container">
        <div class="sec-head reveal"><span class="eyebrow" data-i18n="revEyebrow"></span><h2 data-i18n="revTitle"></h2></div>
        <div class="revs">
          <article class="rev reveal"><div class="stars">★★★★★</div><p data-i18n="r1"></p><small data-i18n="r1a"></small></article>
          <article class="rev reveal"><div class="stars">★★★★★</div><p data-i18n="r2"></p><small data-i18n="r2a"></small></article>
          <article class="rev reveal"><div class="stars">★★★★★</div><p data-i18n="r3"></p><small data-i18n="r3a"></small></article>
        </div>
      </div>
    </section>

    <section id="contact" style="padding-top:12px">
      <div class="container">
        <div class="cta-box reveal">
          <h2 data-i18n="ctaTitle"></h2>
          <p data-i18n="ctaSub"></p>
          <button type="button" data-open-apply class="btn-gold" style="border:0;cursor:pointer;font-family:inherit" data-i18n="cta"></button>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container">
      <div class="f-grid">
        <div><h4 data-i18n="brand"></h4><p style="font-size:13px;color:var(--muted)" data-i18n="tag"></p></div>
        <div><h4 data-i18n="fCol1"></h4><a href="#pillars" data-i18n="p1t"></a> <span style="opacity:0.3">·</span> <a href="#pillars" data-i18n="p2t"></a> <span style="opacity:0.3">·</span> <a href="#pillars" data-i18n="p3t"></a></div>
        <div><h4 data-i18n="fCol2"></h4><a href="#numbers" data-i18n="nav2"></a> <span style="opacity:0.3">·</span> <a href="#elite" data-i18n="nav1"></a> <span style="opacity:0.3">·</span> <a href="#reviews" data-i18n="nav4"></a></div>
        <div><h4 data-i18n="fCol3"></h4><span>${esc(ctx.city)}</span><span>${esc(ctx.phone)}</span><button type="button" data-open-apply style="background:none;border:0;padding:0;color:var(--gold);font:inherit;font-size:13px;cursor:pointer" data-i18n="cta"></button></div>
      </div>
      <div class="f-bot"><span data-i18n="copy"></span><span>SitePilot</span></div>
    </div>
  </footer>

  <!-- Native Executive Advisory Application Modal -->
  <div id="amirisApplyModal" style="position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.8);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:20px">
    <div style="width:min(500px,100%);background:#0b0b0e;border:1px solid rgba(254,187,73,.4);border-radius:18px;padding:30px;color:#f8fafc">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px">
        <h3 style="font-size:20px;font-weight:900;color:#febb49" data-i18n="cta">تقديم طلب</h3>
        <button type="button" id="closeAmirisModal" style="width:32px;height:32px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:transparent;color:#fff;font-size:18px;cursor:pointer">×</button>
      </div>
      <form id="amirisApplyForm" style="display:flex;flex-direction:column;gap:12px">
        <input type="text" required placeholder="Full Name / الاسم الكامل" style="padding:12px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#121217;color:#fff;font-family:inherit" />
        <input type="text" required placeholder="Company or Brand / اسم الشركة أو العلامة" style="padding:12px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#121217;color:#fff;font-family:inherit" />
        <input type="email" required placeholder="Executive Email / البريد التنفيذي" style="padding:12px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#121217;color:#fff;font-family:inherit" />
        <select style="padding:12px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#121217;color:#fff;font-family:inherit">
          <option>Annual Revenue: $1M – $5M</option>
          <option>Annual Revenue: $5M – $20M</option>
          <option>Annual Revenue: $20M+</option>
        </select>
        <textarea rows="3" required placeholder="Primary Growth Objective / هدف النمو الأساسي..." style="padding:12px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#121217;color:#fff;font-family:inherit"></textarea>
        <button type="submit" class="btn-gold" style="width:100%;justify-content:center;border:0;cursor:pointer;font-family:inherit" data-i18n="cta"></button>
        <div id="amirisApplyOk" style="display:none;padding:12px;border-radius:10px;border:1px solid rgba(254,187,73,.45);background:rgba(254,187,73,.12);color:#febb49;font-size:13px;font-weight:700;text-align:center"></div>
      </form>
    </div>
  </div>
  <!-- amiris-exact-v6 -->
  ${sharedRuntimeScript(JSON.stringify(i18n))}
  <script>
  (function(){
    var m = document.getElementById('amirisApplyModal');
    var ok = document.getElementById('amirisApplyOk');
    document.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('[data-open-apply]') : null;
      if(b){ e.preventDefault(); ok.style.display='none'; m.style.display='flex'; }
    });
    document.getElementById('closeAmirisModal').onclick = function(){ m.style.display='none'; };
    m.onclick = function(e){ if(e.target === m) m.style.display='none'; };
    document.getElementById('amirisApplyForm').onsubmit = function(e){
      e.preventDefault();
      var l = document.documentElement.lang || 'ar';
      ok.textContent = l==='ar' ? 'تم استلام طلبك التنفيذي بسرية تامة. سيتواصل معك الشريك المختص خلال 24 ساعة.' : l==='tr' ? 'Başvurunuz gizlilikle alındı. Kıdemli ortağımız 24 saat içinde dönüş yapacaktır.' : 'Confidential application received. A managing partner will respond within 24 hours.';
      ok.style.display = 'block';
      this.reset();
    };
  })();
  </script>
</body>
</html>`;
}

/**
 * 3. SPECIALTY CAFE (100% Faithful to www.milecafe.ae)
 * Exact Extracted Palette: Crisp White (#ffffff), Vanilla Cream (#fffbf1), Warm Linen (#FAF0E6), Deep Espresso (#893a0e), Terracotta (#b8492e), Dark Ink (#2d2d2d)
 */
export function buildSpecialtyCafeHtml(ctx: SignatureSiteContext): string {
  const i18n = {
    ar: {
      brand: ctx.nameAR,
      nav1: 'خدماتنا', nav2: 'القائمة', nav3: 'الاستدامة', nav4: 'تواصل معنا', cta: 'عرض القائمة',
      tag: 'قهوة مختصة عصرية · محمصة يومياً',
      h1: 'قهوة مختصة تُحضَّر بشغف وجودة هادفة',
      sub: 'محاصيل منتقاة بعناية وتجربة ضيافة دافئة تجمع بين النكهة الأصيلة، الابتكار، والروح العصرية.',
      ctaBook: 'احجز ضيافتك',
      srvEyebrow: 'خدماتنا', srvTitle: 'تقدم علامتنا باقة متكاملة من تجارب القهوة المختصة',
      s1t: 'بار القهوة المختصة', s1d: 'قهوة مختصة يومية تُحضَّر بأرقى المحاصيل وأسلوب التحضير الكلاسيكي.', s1p1: 'مشروبات التوقيع', s1p2: 'إسبريسو وماتشا',
      s2t: 'ضيافة الفعاليات والمؤتمرات', s2d: 'بار قهوة متنقل باحترافية عالية لفعاليات الشركات والمناسبات الخاصة.', s2p1: 'خدمة الشركات', s2p2: 'تجمعات خاصة',
      s3t: 'المنصات المؤقتة والتنشيط', s3d: 'تجهيزات تفاعلية للمعارض والمهرجانات والافتتاحات التجارية.', s3p1: 'معارض ومهرجانات', s3p2: 'إطلاقات العلامات',
      s4t: 'الأعراس والمناسبات الراقية', s4d: 'تجربة ضيافة قهوة وحلويات مصممة خصيصاً لذوق ضيوفكم.', s4p1: 'قائمة مخصصة', s4p2: 'طاقم باريستا',
      menuEyebrow: 'قائمة المشروبات والمخبوزات', menuTitle: 'اختر مشروبك المفضل',
      t1: 'قهوة ساخنة', t2: 'مشروبات باردة', t3: 'مخبوزات وحلويات',
      i1: 'إسبريسو مزدوج — محصول إثيوبي', i2: 'تقطير V60 يدوي — محصول كولومبي', i3: 'فلات وايت كلاسيكي', i4: 'كورتادو التوقيع الخاص',
      c1: 'آيس سبانيش لاتيه', c2: 'كولد برو 18 ساعة', c3: 'ماتشا لاتيه باردة فاخرة', c4: 'آيس V60 صيفي منعش',
      b1: 'كرواسون زبدة فرنسية طازج', b2: 'توست أفوكادو وبيض بوشيه', b3: 'تشيزكيك سان سيباستيان', b4: 'كوكيز شوكولاتة بلجيكية دافئة',
      qEyebrow: 'التركيز على الاستدامة', qTitle: 'جودة هادفة في كل فنجان',
      q1t: 'التوريد الأخلاقي', q1d: 'حصول مباشر على أجود حبوب القهوة من مزارع موثوقة وعادلة.',
      q2t: 'ابتكار القائمة', q2d: 'تطوير مستمر للوصفات يرفع جودة النكهة والثبات في كل تقديم.',
      q3t: 'تشغيل منخفض الهدر', q3d: 'أكواب صديقة للبيئة وأنظمة تشغيل ذكية تقلل الأثر البيئي.',
      storyEyebrow: 'قصتنا', storyTitle: 'دفء اللقاء وصفاء الفنجان منذ اليوم الأول',
      storyP: 'تأسست علامتنا برؤية بسيطة: الارتقاء بتجربة القهوة اليومية عبر الجودة، الإبداع، والضيافة الدافئة. من الخلطات المميزة إلى تفاصيل المكان، صُمم كل عنصر ليترك أثراً جميلاً.',
      gitEyebrow: 'تواصل معنا', gitTitle: 'أرسل استفسارك أو طلب الفعاليات',
      fReason1: 'استفسار عام', fReason2: 'حجز فعالية وضياقة', fReason3: 'شراكة تجارية',
      fSend: 'إرسال الطلب الآن', fSent: 'تم استلام طلبك بنجاح — سيتواصل فريقنا معك قريباً!',
      cInfo1: 'الهاتف', cInfo2: 'المدينة والموقع', cInfo3: 'ساعات العمل', cHours: 'يومياً · 7:30 ص — 11:30 م',
      hEyebrow: 'تشرّفنا بخدمة', hSub: 'شراكات ضيافة مميزة مع نخبة المؤسسات والشركات الرائدة',
      p1: 'المركز المالي', p2: 'حي التصميم', p3: 'مؤتمرات الأعمال', p4: 'معارض الفنون',
      fSrv: 'خدماتنا', fCon: 'معلومات التواصل',
      copy: `© ${new Date().getFullYear()} ${ctx.nameAR}. جميع الحقوق محفوظة · تم التطوير بواسطة SitePilot`,
    },
    en: {
      brand: ctx.nameEN,
      nav1: 'Services', nav2: 'Menu', nav3: 'Sustainability', nav4: 'Contact', cta: 'View Menu',
      tag: 'MODERN SPECIALTY COFFEE · ROASTED DAILY',
      h1: 'Specialty Coffee Crafted with Passion & Quality',
      sub: 'A modern coffee house built on ethical sourcing, signature recipes, and effortless community hospitality.',
      ctaBook: 'Book Catering',
      srvEyebrow: 'Our Services', srvTitle: 'Premium Coffee Experiences Inside & Beyond',
      s1t: 'In-house Coffee Service', s1d: 'Daily specialty coffee prepared with curated beans and classic technique.', s1p1: 'Signature Drinks', s1p2: 'Espresso & Matcha',
      s2t: 'Event Catering', s2d: 'Professional mobile coffee setups for corporate summits and gatherings.', s2p1: 'Corporate Service', s2p2: 'Private Gatherings',
      s3t: 'Pop-ups & Activations', s3d: 'Interactive specialty coffee bars tailored for festivals and brand launches.', s3p1: 'Festivals & Expos', s3p2: 'Brand Activations',
      s4t: 'Weddings & Private Events', s4d: 'Bespoke tasting menus and dedicated baristas crafted for milestone nights.', s4p1: 'Bespoke Menu', s4p2: 'Dedicated Baristas',
      menuEyebrow: 'Signature Menu', menuTitle: 'Choose Your Favorite Pour',
      t1: 'Hot Coffee', t2: 'Cold Signatures', t3: 'Bakery & Pastry',
      i1: 'Double Espresso — Ethiopian Heirloom', i2: 'Hand-Poured V60 — Colombian Harvest', i3: 'Classic Velvet Flat White', i4: 'House Signature Cortado',
      c1: 'Iced Spanish Latte', c2: '18-Hour Slow Cold Brew', c3: 'Ceremonial Iced Matcha', c4: 'Summer Citrus Iced V60',
      b1: 'French Butter Croissant', b2: 'Sourdough Avocado Toast', b3: 'San Sebastian Cheesecake', b4: 'Warm Belgian Chocolate Cookie',
      qEyebrow: 'Sustainability Focus', qTitle: 'Quality with Purpose',
      q1t: 'Ethical Sourcing', q1d: 'High-quality single-origin beans harvested by trusted farming partners.',
      q2t: 'Menu Innovation', q2d: 'Continuous R&D elevating flavor clarity, texture, and consistency.',
      q3t: 'Low-Waste Operations', q3d: 'Eco-friendly packaging and smart prep workflows reducing footprint.',
      storyEyebrow: 'Our Story', storyTitle: 'Elevating Everyday Coffee Rituals',
      storyP: 'Founded with a simple vision: elevate the everyday coffee experience through honest ingredients, warm architectural spaces, and modern craftsmanship.',
      gitEyebrow: 'Get In Touch', gitTitle: 'Inquiry & Event Booking',
      fReason1: 'General Inquiry', fReason2: 'Event Request', fReason3: 'Collaboration',
      fSend: 'Submit Request', fSent: 'Thank you — our hospitality desk will respond shortly!',
      cInfo1: 'Phone', cInfo2: 'Location', cInfo3: 'Hours', cHours: 'Daily · 7:30 AM — 11:30 PM',
      hEyebrow: 'Honored to Serve', hSub: 'Trusted by leading institutions, venues, and cultural gatherings',
      p1: 'Financial District', p2: 'Design Quarter', p3: 'Executive Summits', p4: 'Art & Culture Houses',
      fSrv: 'Our Services', fCon: 'Connect With Us',
      copy: `© ${new Date().getFullYear()} ${ctx.nameEN}. All Rights Reserved · Powered by SitePilot`,
    },
    tr: {
      brand: ctx.nameTR,
      nav1: 'Hizmetler', nav2: 'Menü', nav3: 'Sürdürülebilirlik', nav4: 'İletişim', cta: 'Menüyü Gör',
      tag: 'MODERN NİTELİKLİ KAHVE · GÜNLÜK KAVURMA',
      h1: 'Tutku ve Kaliteyle Hazırlanan Nitelikli Kahve',
      sub: 'Etik tedarik, özgün reçeteler ve sıcak misafirperverlik anlayışı üzerine kurulu çağdaş kahve deneyimi.',
      ctaBook: 'Catering Talep Et',
      srvEyebrow: 'Hizmetlerimiz', srvTitle: 'Kafemizde ve Etkinliklerinizde Kusursuz Servis',
      s1t: 'Kafe Kahve Servisi', s1d: 'Seçkin çekirdekler ve klasik tekniklerle hazırlanan günlük nitelikli kahveler.', s1p1: 'İmza İçecekler', s1p2: 'Espresso & Matcha',
      s2t: 'Etkinlik & Catering', s2d: 'Kurumsal zirveler ve özel davetler için profesyonel mobil kahve barı.', s2p1: 'Kurumsal Servis', s2p2: 'Özel Toplantılar',
      s3t: 'Pop-up & Aktivasyon', s3d: 'Fuarlar, festivaller ve marka lansmanları için etkileyici kahve deneyimi.', s3p1: 'Festivaller', s3p2: 'Marka Etkinlikleri',
      s4t: 'Düğün & Özel Davetler', s4d: 'Özel günleriniz için kişiselleştirilmiş menü ve uzman barista ekibi.', s4p1: 'Özel Menü', s4p2: 'Uzman Baristalar',
      menuEyebrow: 'İmza Menü', menuTitle: 'Favori Lezzetinizi Seçin',
      t1: 'Sıcak Kahveler', t2: 'Soğuk İmzalar', t3: 'Fırın & Tatlılar',
      i1: 'Double Espresso — Etiyopya', i2: 'El Demleme V60 — Kolombiya', i3: 'Klasik Flat White', i4: 'İmza Cortado',
      c1: 'Buzlu Spanish Latte', c2: '18 Saat Cold Brew', c3: 'Seremoniyel Buzlu Matcha', c4: 'Narenciyeli Buzlu V60',
      b1: 'Fransız Tereyağlı Kruvasan', b2: 'Ekşi Mayalı Avokado Tost', b3: 'San Sebastian Cheesecake', b4: 'Sıcak Belçika Çikolatalı Kurabiye',
      qEyebrow: 'Sürdürülebilirlik Odağı', qTitle: 'Her Fincanda Amaçlı Kalite',
      q1t: 'Etik Tedarik', q1d: 'Güvenilir ve adil çiftliklerden özenle seçilmiş yüksek kaliteli çekirdekler.',
      q2t: 'Menü İnovasyonu', q2d: 'Lezzet ve tutarlılığı sürekli yukarı taşıyan Ar-Ge reçeteleri.',
      q3t: 'Düşük Atıklı Operasyon', q3d: 'Çevre dostu ambalajlar ve akıllı atık azaltma süreçleri.',
      storyEyebrow: 'Hikâyemiz', storyTitle: 'Gündelik Kahve Keyfini Zirveye Taşıyoruz',
      storyP: 'Kalite, yaratıcılık ve sıcak bir atmosferle her ziyareti unutulmaz kılma vizyonuyla yola çıktık.',
      gitEyebrow: 'İletişime Geçin', gitTitle: 'Soru ve Etkinlik Rezervasyonu',
      fReason1: 'Genel Bilgi', fReason2: 'Etkinlik Talebi', fReason3: 'İş Birliği',
      fSend: 'Talebi Gönder', fSent: 'Talebiniz alındı — ekibimiz en kısa sürede dönüş yapacaktır!',
      cInfo1: 'Telefon', cInfo2: 'Konum', cInfo3: 'Çalışma Saatleri', cHours: 'Her gün · 07:30 — 23:30',
      hEyebrow: 'Hizmet Vermekten Gurur Duyduklarımız', hSub: 'Önde gelen kurumlar ve seçkin organizasyonlarla iş birlikleri',
      p1: 'Finans Merkezi', p2: 'Tasarım Bölgesi', p3: 'İş Zirveleri', p4: 'Kültür & Sanat',
      fSrv: 'Hizmetlerimiz', fCon: 'Bize Ulaşın',
      copy: `© ${new Date().getFullYear()} ${ctx.nameTR}. Tüm Hakları Saklıdır · SitePilot tarafından geliştirildi`,
    },
  };

  const cafeFormScript = `<script>
(function(){
  var f = document.getElementById('mile-contact-form');
  if(!f) return;
  f.addEventListener('submit', function(e){
    e.preventDefault();
    var msg = document.getElementById('mile-sent');
    if(msg){ msg.style.display = 'block'; }
    f.reset();
  });
})();
</script>`;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(ctx.nameAR)}</title>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;700;800&family=Cairo:wght@500;700;800;900&display=swap" rel="stylesheet" />
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  :root{--white:#ffffff;--vanilla:#fffbf1;--linen:#FAF0E6;--espresso:#893a0e;--terra:#b8492e;--coral:#e85854;--ink:#2d2d2d;--muted:#6b5b52}
  html{scroll-behavior:smooth}
  body{font-family:'Cairo','Bricolage Grotesque',sans-serif;background:var(--white);color:var(--ink);line-height:1.65;overflow-x:hidden}
  a{text-decoration:none;color:inherit}
  .container{max-width:1180px;margin:0 auto;padding:0 22px}
  header{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.94);backdrop-filter:blur(12px);border-bottom:1px solid rgba(137,58,14,.1)}
  .nav{height:74px;display:flex;align-items:center;justify-content:space-between;gap:14px}
  .brand{font-size:19px;font-weight:900;color:var(--espresso);letter-spacing:.02em}
  .links{display:flex;gap:26px;font-size:13.5px;font-weight:700;color:var(--muted)}
  .links a:hover{color:var(--espresso)}
  .actions{display:flex;align-items:center;gap:10px}
  .langs{display:flex;background:var(--linen);border-radius:999px;padding:3px}
  .langs button{border:0;background:transparent;padding:4px 9px;border-radius:999px;font-size:11px;font-weight:800;color:var(--muted);cursor:pointer;font-family:inherit}
  .langs button[data-active="1"]{background:var(--espresso);color:#fff}
  .btn-e{padding:11px 22px;border-radius:999px;background:var(--espresso);color:#fff;font-size:13px;font-weight:800;display:inline-flex;align-items:center;gap:8px;transition:transform .2s,background .2s;border:0;cursor:pointer;font-family:inherit}
  .btn-e:hover{background:var(--terra);transform:translateY(-2px)}
  .btn-o{padding:11px 22px;border-radius:999px;border:1.5px solid rgba(137,58,14,.3);color:var(--espresso);font-size:13px;font-weight:800;display:inline-flex;align-items:center;gap:8px}
  .btn-o:hover{border-color:var(--espresso);background:var(--vanilla)}
  /* Hero + Arch */
  .hero{padding:56px 0 80px;background:linear-gradient(180deg,var(--vanilla) 0%,#fff 100%)}
  .hero-grid{display:grid;grid-template-columns:1.05fr .95fr;gap:48px;align-items:center}
  .eyebrow{font-size:12px;font-weight:800;color:var(--terra);letter-spacing:.12em;text-transform:uppercase;margin-bottom:10px;display:inline-block}
  .hero h1{font-size:clamp(34px,4.5vw,56px);font-weight:900;line-height:1.14;color:var(--ink);margin-bottom:18px}
  .hero p{font-size:16px;color:var(--muted);margin-bottom:28px;max-width:520px}
  .hero-btns{display:flex;flex-wrap:wrap;gap:12px}
  .arch-wrap{display:flex;justify-content:center}
  .arch{width:100%;max-width:430px;aspect-ratio:4/4.6;border-radius:220px 220px 28px 28px;overflow:hidden;border:6px solid var(--linen);box-shadow:0 28px 60px -22px rgba(137,58,14,.3)}
  .arch img{width:100%;height:100%;object-fit:cover;animation:kb 22s ease-in-out infinite}
  @keyframes kb{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
  section{padding:76px 0}
  .sec-head{margin-bottom:38px;max-width:650px}
  .sec-head h2{font-size:clamp(26px,3.2vw,40px);font-weight:900;line-height:1.2}
  /* 4 Services Grid */
  .srv-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:22px}
  .srv-card{background:var(--vanilla);border:1px solid rgba(137,58,14,.12);border-radius:22px;padding:30px;transition:.28s}
  .srv-card:hover{transform:translateY(-5px);box-shadow:0 20px 44px -22px rgba(137,58,14,.26);border-color:var(--espresso)}
  .srv-card h3{font-size:20px;font-weight:900;color:var(--espresso);margin-bottom:8px}
  .srv-card p{font-size:14px;color:var(--muted);margin-bottom:14px}
  .tags{display:flex;flex-wrap:wrap;gap:8px}
  .tags span{font-size:11.5px;font-weight:800;padding:5px 12px;border-radius:999px;background:#fff;border:1px solid rgba(137,58,14,.16);color:var(--terra)}
  /* Menu Tabs */
  .menu-sec{background:var(--linen)}
  .tabs{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:26px}
  .tab-btn{padding:10px 20px;border-radius:999px;border:1px solid rgba(137,58,14,.22);background:#fff;font-family:inherit;font-size:13px;font-weight:800;color:var(--ink);cursor:pointer;transition:.2s}
  .tab-btn[data-active="1"]{background:var(--espresso);border-color:var(--espresso);color:#fff}
  .menu-list{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
  .menu-row{background:var(--vanilla);border-radius:16px;padding:18px 22px;display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid rgba(137,58,14,.1)}
  .price{font-weight:900;color:var(--espresso);font-family:monospace;font-size:15px}
  /* Quality 3 Cards */
  .three-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
  .q-card{background:var(--vanilla);border:1px solid rgba(137,58,14,.1);border-top:3px solid var(--espresso);border-radius:16px;padding:24px}
  .q-card h3{font-size:18px;font-weight:900;color:var(--espresso);margin-bottom:8px}
  .q-card p{font-size:14px;color:var(--muted)}
  /* Story Banner */
  .story-box{background:linear-gradient(135deg,var(--espresso),var(--terra));color:#fff;border-radius:28px;padding:50px 42px;display:grid;grid-template-columns:1.1fr .9fr;gap:36px;align-items:center}
  .story-box p{color:#fae8df;font-size:15px;margin-top:12px}
  .story-img{border-radius:20px;overflow:hidden;aspect-ratio:4/3}
  .story-img img{width:100%;height:100%;object-fit:cover}
  /* Get In Touch Card */
  .git-grid{display:grid;grid-template-columns:1.1fr .9fr;gap:28px;align-items:stretch}
  .git-form{background:var(--vanilla);border:1px solid rgba(137,58,14,.14);border-radius:24px;padding:30px;display:flex;flex-direction:column;gap:14px}
  .git-form select,.git-form input,.git-form textarea{width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(137,58,14,.2);background:#fff;font-family:inherit;font-size:14px}
  .c-cards{display:grid;gap:14px}
  .c-card{background:#fff;border:1px solid rgba(137,58,14,.12);border-radius:18px;padding:20px 22px}
  .c-card small{display:block;font-size:11.5px;color:var(--terra);font-weight:800}
  .c-card strong{font-size:16px;color:var(--ink)}
  /* Honored to Serve */
  .partners{background:var(--linen);padding:52px 0;text-align:center}
  .p-logos{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:24px}
  .p-logo{background:#fff;border:1px solid rgba(137,58,14,.12);border-radius:14px;padding:18px;font-weight:900;color:var(--espresso);font-size:14px}
  /* 3-Col Footer */
  footer{background:var(--espresso);color:#fff;padding:56px 0 32px}
  .f-grid{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:28px;padding-bottom:32px;border-bottom:1px solid rgba(255,255,255,.16)}
  .f-grid h4{font-size:13px;font-weight:900;color:#ffe4c4;margin-bottom:12px}
  .f-grid a,.f-grid span{display:block;font-size:13.5px;color:rgba(255,255,255,.8);margin-bottom:8px}
  .f-bot{padding-top:22px;text-align:center;font-size:12.5px;color:rgba(255,255,255,.78)}
  .reveal{opacity:0;transform:translateY(20px);transition:opacity .65s ease,transform .65s cubic-bezier(.16,1,.3,1)}
  .reveal.is-in{opacity:1;transform:none}
  @media(max-width:880px){.hero-grid,.srv-grid,.three-grid,.story-box,.menu-list,.git-grid,.p-logos,.f-grid{grid-template-columns:1fr}.links{display:none}}
</style>
</head>
<body>
  <header>
    <div class="container nav">
      <a href="#top" class="brand" data-i18n="brand">${esc(ctx.nameAR)}</a>
      <nav class="links">
        <a href="#services" data-i18n="nav1"></a>
        <a href="#menu" data-i18n="nav2"></a>
        <a href="#purpose" data-i18n="nav3"></a>
        <a href="#contact" data-i18n="nav4"></a>
      </nav>
      <div class="actions">
        <div class="langs">
          <button data-lang-btn="ar" data-active="1">AR</button>
          <button data-lang-btn="tr">TR</button>
          <button data-lang-btn="en">EN</button>
        </div>
        <a href="#menu" class="btn-e" data-i18n="cta"></a>
      </div>
    </div>
  </header>

  <main id="top">
    <section class="hero">
      <div class="container hero-grid">
        <div class="reveal is-in">
          <span class="eyebrow" data-i18n="tag"></span>
          <h1 data-i18n="h1"></h1>
          <p data-i18n="sub"></p>
          <div class="hero-btns">
            <a href="#menu" class="btn-e" data-i18n="cta"></a>
            <a href="#contact" class="btn-o" data-i18n="ctaBook"></a>
          </div>
        </div>
        <div class="arch-wrap reveal is-in"><div class="arch"><img src="${esc(ctx.coverImage)}" alt="${esc(ctx.nameAR)}" /></div></div>
      </div>
    </section>

    <section id="services" style="padding-top:16px">
      <div class="container">
        <div class="sec-head reveal"><span class="eyebrow" data-i18n="srvEyebrow"></span><h2 data-i18n="srvTitle"></h2></div>
        <div class="srv-grid">
          <div class="srv-card reveal"><h3 data-i18n="s1t"></h3><p data-i18n="s1d"></p><div class="tags"><span data-i18n="s1p1"></span><span data-i18n="s1p2"></span></div></div>
          <div class="srv-card reveal"><h3 data-i18n="s2t"></h3><p data-i18n="s2d"></p><div class="tags"><span data-i18n="s2p1"></span><span data-i18n="s2p2"></span></div></div>
          <div class="srv-card reveal"><h3 data-i18n="s3t"></h3><p data-i18n="s3d"></p><div class="tags"><span data-i18n="s3p1"></span><span data-i18n="s3p2"></span></div></div>
          <div class="srv-card reveal"><h3 data-i18n="s4t"></h3><p data-i18n="s4d"></p><div class="tags"><span data-i18n="s4p1"></span><span data-i18n="s4p2"></span></div></div>
        </div>
      </div>
    </section>

    <section id="menu" class="menu-sec">
      <div class="container">
        <div class="sec-head reveal"><span class="eyebrow" data-i18n="menuEyebrow"></span><h2 data-i18n="menuTitle"></h2></div>
        <div class="tabs">
          <button class="tab-btn" data-tab-group="cafe" data-tab-target="hot" data-active="1" data-i18n="t1"></button>
          <button class="tab-btn" data-tab-group="cafe" data-tab-target="cold" data-i18n="t2"></button>
          <button class="tab-btn" data-tab-group="cafe" data-tab-target="bake" data-i18n="t3"></button>
        </div>
        <div class="menu-list" data-tab-panel="cafe" data-tab-id="hot">
          <div class="menu-row"><strong data-i18n="i1"></strong><span class="price">$4.5</span></div>
          <div class="menu-row"><strong data-i18n="i2"></strong><span class="price">$6.0</span></div>
          <div class="menu-row"><strong data-i18n="i3"></strong><span class="price">$5.0</span></div>
          <div class="menu-row"><strong data-i18n="i4"></strong><span class="price">$5.5</span></div>
        </div>
        <div class="menu-list" data-tab-panel="cafe" data-tab-id="cold" style="display:none">
          <div class="menu-row"><strong data-i18n="c1"></strong><span class="price">$6.5</span></div>
          <div class="menu-row"><strong data-i18n="c2"></strong><span class="price">$5.5</span></div>
          <div class="menu-row"><strong data-i18n="c3"></strong><span class="price">$6.5</span></div>
          <div class="menu-row"><strong data-i18n="c4"></strong><span class="price">$6.0</span></div>
        </div>
        <div class="menu-list" data-tab-panel="cafe" data-tab-id="bake" style="display:none">
          <div class="menu-row"><strong data-i18n="b1"></strong><span class="price">$4.0</span></div>
          <div class="menu-row"><strong data-i18n="b2"></strong><span class="price">$9.5</span></div>
          <div class="menu-row"><strong data-i18n="b3"></strong><span class="price">$7.5</span></div>
          <div class="menu-row"><strong data-i18n="b4"></strong><span class="price">$4.5</span></div>
        </div>
      </div>
    </section>

    <section id="purpose">
      <div class="container">
        <div class="sec-head reveal"><span class="eyebrow" data-i18n="qEyebrow"></span><h2 data-i18n="qTitle"></h2></div>
        <div class="three-grid">
          <div class="q-card reveal"><h3 data-i18n="q1t"></h3><p data-i18n="q1d"></p></div>
          <div class="q-card reveal"><h3 data-i18n="q2t"></h3><p data-i18n="q2d"></p></div>
          <div class="q-card reveal"><h3 data-i18n="q3t"></h3><p data-i18n="q3d"></p></div>
        </div>
      </div>
    </section>

    <section style="padding-top:10px">
      <div class="container">
        <div class="story-box reveal">
          <div>
            <span style="font-size:12px;letter-spacing:.14em;opacity:.85;font-weight:800" data-i18n="storyEyebrow"></span>
            <h2 style="font-size:clamp(24px,3vw,36px);font-weight:900;margin-top:8px" data-i18n="storyTitle"></h2>
            <p data-i18n="storyP"></p>
          </div>
          <div class="story-img"><img src="${esc(ctx.coverImage)}" alt="${esc(ctx.nameAR)}" /></div>
        </div>
      </div>
    </section>

    <section id="contact" style="padding-top:20px">
      <div class="container">
        <div class="sec-head reveal"><span class="eyebrow" data-i18n="gitEyebrow"></span><h2 data-i18n="gitTitle"></h2></div>
        <div class="git-grid">
          <form id="mile-contact-form" class="git-form reveal">
            <select><option data-i18n="fReason1"></option><option data-i18n="fReason2"></option><option data-i18n="fReason3"></option></select>
            <input type="text" required placeholder="Name / الاسم" />
            <input type="email" required placeholder="Email / البريد الإلكتروني" />
            <textarea rows="3" required placeholder="Message / رسالتك..."></textarea>
            <button type="submit" class="btn-e" style="justify-content:center" data-i18n="fSend"></button>
            <div id="mile-sent" style="display:none;color:var(--espresso);font-weight:800;font-size:13px" data-i18n="fSent"></div>
          </form>
          <div class="c-cards reveal">
            <div class="c-card"><small data-i18n="cInfo1"></small><strong>${esc(ctx.phone)}</strong></div>
            <div class="c-card"><small data-i18n="cInfo2"></small><strong>${esc(ctx.city)}</strong></div>
            <div class="c-card"><small data-i18n="cInfo3"></small><strong data-i18n="cHours"></strong></div>
          </div>
        </div>
      </div>
    </section>

    <section class="partners">
      <div class="container">
        <h3 style="font-size:24px;font-weight:900;color:var(--espresso)" data-i18n="hEyebrow"></h3>
        <p style="color:var(--muted);font-size:14px;margin-top:6px" data-i18n="hSub"></p>
        <div class="p-logos">
          <div class="p-logo" data-i18n="p1"></div>
          <div class="p-logo" data-i18n="p2"></div>
          <div class="p-logo" data-i18n="p3"></div>
          <div class="p-logo" data-i18n="p4"></div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container">
      <div class="f-grid">
        <div><h4 data-i18n="brand"></h4><span data-i18n="tag"></span></div>
        <div><h4 data-i18n="fSrv"></h4><a href="#services" data-i18n="s1t"></a> <span style="opacity:0.3">·</span> <a href="#services" data-i18n="s2t"></a> <span style="opacity:0.3">·</span> <a href="#services" data-i18n="s3t"></a> <span style="opacity:0.3">·</span> <a href="#services" data-i18n="s4t"></a></div>
        <div><h4 data-i18n="fCon"></h4><span>${esc(ctx.phone)}</span><span>${esc(ctx.city)}</span><a href="#contact" data-i18n="ctaBook"></a></div>
      </div>
      <div class="f-bot" data-i18n="copy"></div>
    </div>
  </footer>
  <!-- milecafe-exact-v6 -->
  ${sharedRuntimeScript(JSON.stringify(i18n))}
  ${cafeFormScript}
</body>
</html>`;
}

/**
 * 4. CLASSIC MOTORS (100% Faithful to neoclassicmotors.com)
 * Exact Extracted Palette: Deep Forest (#16352d), British Racing Emerald (#005744),
 * Heritage Parchment (#e9eada), Olive (#5f785b), Champagne Gold (#dfbf8a),
 * Footer Gradient (#6b7d53 -> #758660 -> #44523a)
 */
export function buildClassicMotorsHtml(ctx: SignatureSiteContext): string {
  const brandEN = esc(ctx.nameEN);
  const city = esc(ctx.city);
  const heroImg = esc(ctx.coverImage || '/stock/sig-motors.webp');
  const i18n = {
    en: {
      brand: ctx.nameEN,
      navStory: 'The Story',
      navProcess: 'The Process',
      navServices: 'Services',
      navArticles: 'Articles',
      navInquiry: 'Inquiry',
      langToggle: 'العربية',
      heroH1: 'The future statement lives in the past',
      heroSub: `Online classic car dealership${ctx.city ? ' based in ' + ctx.city : ''}`,
      heroTag: 'Buy . Sell . Sourcing',
      heroCta: 'Send Inquiry',
      storyEye: 'The Story',
      storyH2: 'Future is past forward',
      storyP: `Founded by dedicated collectors, ${ctx.nameEN} grew from years of collecting, observing, and preserving. Classic cars were never seen as old machines. They were seen as statements shaped by time. We bring rare and authentic classics to collectors who value meaning over trends. Every car is chosen for its story, condition, and original identity, connecting collectors through a clear and trusted process.`,
      srvEye: 'Services',
      srvH2: 'Beyond Ordinary Dealerships',
      b1t: 'Buy',
      b1d: 'Buy classic cars. We curate rare and iconic classic cars for serious collectors. Each car goes through careful inspection and verification.',
      b1c: 'Explore Collection',
      b2t: 'Sell',
      b2d: 'Sell your classic car. We help owners sell their classic cars to the right collectors. Fair valuation. Professional handling. Trusted network.',
      b2c: 'Sell Your Car',
      b3t: 'Sourcing',
      b3d: 'Private classic car sourcing for specific requests. We search, verify, and secure the exact car you seek. Discreet. Focused. Collector led.',
      b3c: 'Request Sourcing',
      colEye: 'Curated Collection',
      colH2: 'Automotive Masterpieces',
      m1t: 'Refined Elegance',
      m1d: 'Where sophistication meets timeless style. Every detail reflects a commitment to excellence and refined taste.',
      m2t: 'Heritage Craftsmanship',
      m2d: "Embodying the artistry and tradition that defines the classic car owner's appreciation for authentic craftsmanship.",
      m3t: 'Exclusive Heritage',
      m3d: 'Joining an exclusive circle of connoisseurs who understand that true luxury is an experience, not just ownership.',
      whyEye: 'Our Commitment',
      whyH2: `Why ${ctx.nameEN}`,
      w1t: 'Built for collectors, not traders',
      w2t: 'Focus on long-term value',
      w3t: 'Respect for heritage and design',
      w4t: 'Clear process from start to finish',
      mq1: 'TIMELESS ELEGANCE',
      mq2: 'AUTOMOTIVE HERITAGE',
      mq3: 'DRIVING PASSION',
      mq4: 'REFINED CRAFTSMANSHIP',
      mq5: 'CURATED EXCELLENCE',
      mq6: 'LEGACY PRESERVED',
      promEye: 'Our Promise',
      promH2: 'Where every car transaction is clear, safe, and transparent.',
      promP: `At ${ctx.nameEN}, the promise is a safe, clear, and fully transparent process. You buy, sell, or source a classic car with full visibility, clear steps, and direct communication from start to ownership.`,
      pk1v: '500+',
      pk1l: 'Cars Curated',
      pk2v: '100%',
      pk2l: 'Authenticity Verified',
      procEye: 'The Process',
      procH2: 'Where owning, selling, or sourcing a car stays clear from start to finish',
      ps1: 'Tell us your intent',
      ps2: 'Clear evaluation',
      ps3: 'Verified execution',
      ps4: 'Ownership Completion',
      ctaH3: 'Start your classic car process',
      ctaP: 'Choose your path and share the details. We handle the rest with clarity.',
      chooseSrv: 'Choose service',
      ddBuy: 'Buy a Classic Car',
      ddSell: 'Sell Your Car',
      ddSource: 'Request Private Sourcing',
      herEye: 'Our Heritage',
      herH2: 'A Journey Through Time',
      e1d: '1950s',
      e1t: 'The Golden Era Begins',
      e1p: 'The post-war period sees the birth of iconic marques. Ferrari, Porsche, and Mercedes define what a sports car should be.',
      e2d: '1960s',
      e2t: 'The Age of Elegance',
      e2p: 'Automotive design reaches new heights. The Jaguar E-Type, Aston Martin DB5, and Ferrari 250 GTO become instant legends.',
      e3d: '1970s',
      e3t: 'Performance Redefined',
      e3p: 'Raw power meets refined engineering. The era of supercars begins with Lamborghini and the evolution of the 911.',
      e4d: 'Today',
      e4t: 'Preserving the Legacy',
      e4p: 'We continue the tradition, connecting passionate collectors with the finest examples of automotive artistry.',
      billCta: 'Subscribe to Newsletter',
      footDesc: 'Your trusted partner in discovering and acquiring classic automotive masterpieces that define your lifestyle and identity.',
      fExplore: 'Explore',
      fAbout: 'About',
      fServices: 'Services',
      fRes: 'Resources',
      fGuide: "Buyer's Guide",
      fArticles: 'Articles',
      fContact: 'Contact',
      fConnect: 'Connect',
      fInsta: 'Instagram',
      copyPre: `© 2026 ${ctx.nameEN}. Developed By `,
      modalTitle: 'Send Inquiry',
      namePh: 'Full Name',
      contactPh: 'Email or Phone Number',
      msgPh: 'Marque, year, budget, or consignment details...',
      submitBtn: 'Submit Inquiry',
      okMsg: 'Your inquiry has been received. Our collector specialist will contact you shortly.',
      newsTitle: 'Subscribe to Newsletter',
      newsSub: 'Receive private dispatches on rare arrivals, collector notes, and curated auctions.',
      newsPh: 'Your email address',
      newsBtn: 'Subscribe',
      newsOk: 'Thank you for subscribing to our private collector dispatch.',
    },
    ar: {
      brand: ctx.nameAR,
      navStory: 'القصة',
      navProcess: 'آلية العمل',
      navServices: 'الخدمات',
      navArticles: 'المقالات',
      navInquiry: 'استفسار',
      langToggle: 'English',
      heroH1: 'بيان المستقبل يعيش في الماضي',
      heroSub: `معرض سيارات كلاسيكية عبر الإنترنت${ctx.city ? ' في ' + ctx.city : ''}`,
      heroTag: 'شراء . بيع . توفير نادر',
      heroCta: 'إرسال استفسار',
      storyEye: 'القصة',
      storyH2: 'المستقبل امتداد للماضي',
      storyP: `تأسست ${ctx.nameAR} بشغف عميق لجمع ومراقبة وحفظ السيارات الكلاسيكية النادرة. لم تُرَ هذه السيارات يوماً كآلات قديمة، بل كتحف صقلها الزمن. نختار كل سيارة وفق قصتها وحالتها وهويتها الأصلية، ونربط المقتنين عبر عملية واضحة وموثوقة.`,
      srvEye: 'الخدمات',
      srvH2: 'ما وراء المعارض التقليدية',
      b1t: 'شراء',
      b1d: 'اقتناء السيارات الكلاسيكية. ننتقي أندر التحف والأيقونات الكلاسيكية للمقتنين الجادين بعد فحص وتدقيق شامل.',
      b1c: 'استكشف المجموعة',
      b2t: 'بيع',
      b2d: 'بيع سيارتك الكلاسيكية. نساعد الملاك في الوصول إلى المقتني المناسب بتقييم عادل وتعامل احترافي وشبكة موثوقة.',
      b2c: 'بع سيارتك',
      b3t: 'توفير نادر',
      b3d: 'توفير خاص وسري لطلبات المقتنين المحددة. نبحث ونتحقق ونؤمّن السيارة المطلوبة بدقة وخصوصية تامة.',
      b3c: 'اطلب توفير سيارة',
      colEye: 'المجموعة المختارة',
      colH2: 'تحف ميكانيكية خالدة',
      m1t: 'أناقة رفيعة',
      m1d: 'حيث تلتقي الفخامة بالأسلوب الخالد. كل تفصيل يعكس التزاماً بالتميز والذوق الرفيع.',
      m2t: 'حرفية التراث',
      m2d: 'تجسيد الفن والتقاليد الأصيلة التي تمنح ملاك السيارات الكلاسيكية تقديراً حقيقياً للصناعة المتقنة.',
      m3t: 'إرث حصري',
      m3d: 'الانضمام إلى دائرة خاصة من الذواقة الذين يدركون أن الفخامة الحقيقية تجربة قبل أن تكون مجرد امتلاك.',
      whyEye: 'التزامنا',
      whyH2: `لماذا ${ctx.nameAR}`,
      w1t: 'مبنية للمقتنين، لا للمتداولين',
      w2t: 'التركيز على القيمة طويلة الأمد',
      w3t: 'احترام التراث والتصميم الأصيل',
      w4t: 'عملية واضحة من البداية للنهاية',
      mq1: 'أناقة خالدة',
      mq2: 'إرث السيارات',
      mq3: 'شغف القيادة',
      mq4: 'حرفية رفيعة',
      mq5: 'تميز منتقى',
      mq6: 'تراث محفوظ',
      promEye: 'وعدنا',
      promH2: 'حيث تكون كل صفقة واضحة وآمنة وشفافة بالكامل.',
      promP: `في ${ctx.nameAR}، نعدك بعملية آمنة وواضحة وشفافة تماماً. سواء كنت تشتري أو تبيع أو تبحث عن سيارة كلاسيكية، ستكون معك رؤية كاملة وخطوات واضحة وتواصل مباشر حتى إتمام الملكية.`,
      pk1v: '500+',
      pk1l: 'سيارة منتقاة',
      pk2v: '100%',
      pk2l: 'توثيق الأصالة',
      procEye: 'آلية العمل',
      procH2: 'حيث يبقى الشراء أو البيع أو التوفير واضحاً من البداية حتى النهاية',
      ps1: 'أخبرنا بهدفك',
      ps2: 'تقييم واضح',
      ps3: 'تنفيذ موثق',
      ps4: 'إتمام الملكية',
      ctaH3: 'ابدأ رحلتك في عالم السيارات الكلاسيكية',
      ctaP: 'اختر مسارك وشاركنا التفاصيل، ونتولى الباقي بكل وضوح.',
      chooseSrv: 'اختر الخدمة',
      ddBuy: 'شراء سيارة كلاسيكية',
      ddSell: 'بيع سيارتك',
      ddSource: 'طلب توفير خاص',
      herEye: 'تراثنا',
      herH2: 'رحلة عبر الزمن',
      e1d: 'الخمسينيات',
      e1t: 'بداية العصر الذهبي',
      e1p: 'شهدت فترة ما بعد الحرب ولادة العلامات الأيقونية حيث صاغت فيراري وبورش ومرسيدس مفهوم السيارة الرياضية.',
      e2d: 'الستينيات',
      e2t: 'عصر الأناقة',
      e2p: 'وصل تصميم السيارات إلى آفاق جديدة وأصبحت جاكوار E-Type وأستون مارتن DB5 وفيراري 250 GTO أساطير خالدة.',
      e3d: 'السبعينيات',
      e3t: 'إعادة تعريف الأداء',
      e3p: 'التقت القوة الخام بالهندسة الدقيقة وبدأ عصر السيارات الخارقة مع لامبورغيني وتطور طراز 911.',
      e4d: 'اليوم',
      e4t: 'حفظ الإرث',
      e4p: 'نواصل هذا التقليد الأصيل بربط المقتنين الشغوفين بأجمل نماذج الفن الميكانيكي الكلاسيكي.',
      billCta: 'اشترك في النشرة البريدية',
      footDesc: 'شريكك الموثوق لاكتشاف واقتناء التحف الكلاسيكية التي تعبر عن أسلوب حياتك وهويتك.',
      fExplore: 'استكشف',
      fAbout: 'من نحن',
      fServices: 'الخدمات',
      fRes: 'المصادر',
      fGuide: 'دليل المشتري',
      fArticles: 'المقالات',
      fContact: 'تواصل معنا',
      fConnect: 'تابعنا',
      fInsta: 'إنستغرام',
      copyPre: `© 2026 ${ctx.nameAR}. تم التطوير بواسطة `,
      modalTitle: 'إرسال استفسار',
      namePh: 'الاسم الكامل',
      contactPh: 'البريد الإلكتروني أو رقم الهاتف',
      msgPh: 'الطراز، السنة، الميزانية أو تفاصيل السيارة...',
      submitBtn: 'إرسال الطلب',
      okMsg: 'تم استلام استفسارك بنجاح. سيتواصل معك مستشار المقتنيات قريباً.',
      newsTitle: 'اشترك في النشرة البريدية',
      newsSub: 'احصل على رسائل خاصة حول السيارات النادرة الواصلة وملاحظات المقتنين.',
      newsPh: 'عنوان بريدك الإلكتروني',
      newsBtn: 'اشتراك',
      newsOk: 'شكراً لاشتراكك في نشرة المقتنين الخاصة.',
    },
  };

  return `<!DOCTYPE html>
<html lang="en" dir="ltr" class="scroll-smooth">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${brandEN} - Luxury Classic Cars</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;600;700&family=Pinyon+Script&family=Playfair+Display:wght@500;600;700;800&display=swap" rel="stylesheet" />
<style>
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  :root{
    --nc-forest-deep:#16352d;
    --nc-forest-bright:#005744;
    --nc-cream:#e9eada;
    --nc-olive:#5f785b;
    --nc-gold:#dfbf8a;
    --nc-black:#000000;
    --font-cirka:'Playfair Display','Cormorant Garamond',Georgia,serif;
    --font-script:'Pinyon Script','Brush Script MT',cursive;
    --font-sans:'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
  }
  html{scroll-behavior:smooth}
  body{
    font-family:var(--font-sans);
    background:var(--nc-cream);
    color:var(--nc-forest-deep);
    -webkit-font-smoothing:antialiased;
    overflow-x:hidden;
    line-height:1.5;
  }
  html[lang="ar"] body{font-family:'Cairo',sans-serif}
  html[lang="ar"] .font-cirka{font-family:'Cairo',sans-serif;font-weight:700;letter-spacing:0}
  html[lang="ar"] .font-script{font-family:'Cairo',sans-serif;font-weight:600;font-size:1.15rem}
  a{color:inherit;text-decoration:none}
  button{font-family:inherit;cursor:pointer}
  img{display:block;max-width:100%}
  .font-cirka{font-family:var(--font-cirka)}
  .font-script{font-family:var(--font-script);font-weight:400;letter-spacing:.02em}
  .container{max-width:80rem;margin:0 auto;padding:0 1.5rem}
  .container-sm{max-width:72rem;margin:0 auto}

  /* Navbar */
  .nc-nav{position:fixed;top:0;left:0;right:0;z-index:50;transition:background .3s ease,box-shadow .3s ease,border-color .3s ease;background:transparent}
  .nc-nav.scrolled{background:rgba(233,234,218,.95);backdrop-filter:blur(12px);border-bottom:1px solid rgba(22,53,45,.12);box-shadow:0 4px 20px rgba(22,53,45,.08)}
  .nc-nav-inner{height:4rem;display:flex;align-items:center;justify-content:space-between;gap:1.5rem}
  .nc-logo{display:inline-flex;align-items:center;gap:.55rem;font-family:var(--font-cirka);font-size:1.25rem;font-weight:700;color:var(--nc-cream);letter-spacing:.03em;white-space:nowrap;transition:color .3s ease}
  .nc-nav.scrolled .nc-logo{color:var(--nc-forest-deep)}
  .nc-logo-mark{width:28px;height:28px;border:1.5px solid var(--nc-gold);border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:.7rem;font-family:var(--font-cirka);color:var(--nc-gold);flex-shrink:0}
  .nc-nav.scrolled .nc-logo-mark{border-color:var(--nc-forest-bright);color:var(--nc-forest-bright)}
  .nc-links{display:flex;align-items:center;gap:2rem}
  .nc-links a{font-size:.875rem;font-weight:500;color:var(--nc-cream);transition:color .25s ease;white-space:nowrap}
  .nc-links a:hover{color:var(--nc-gold)}
  .nc-nav.scrolled .nc-links a{color:var(--nc-forest-deep)}
  .nc-nav.scrolled .nc-links a:hover{color:var(--nc-forest-bright)}
  .nc-lang-btn{font-size:.875rem;font-weight:500;padding:.375rem .75rem;border-radius:.375rem;border:1px solid rgba(233,234,218,.35);background:transparent;color:var(--nc-cream);transition:all .25s ease;white-space:nowrap}
  .nc-lang-btn:hover{background:var(--nc-forest-bright);border-color:var(--nc-forest-bright);color:var(--nc-cream)}
  .nc-nav.scrolled .nc-lang-btn{border-color:rgba(22,53,45,.3);color:var(--nc-forest-deep)}
  .nc-nav.scrolled .nc-lang-btn:hover{background:var(--nc-forest-bright);border-color:var(--nc-forest-bright);color:var(--nc-cream)}
  .nc-burger{display:none;background:transparent;border:0;color:var(--nc-cream);padding:.5rem}
  .nc-nav.scrolled .nc-burger{color:var(--nc-forest-deep)}
  .nc-drawer{display:none;position:fixed;top:4rem;left:0;right:0;background:var(--nc-forest-deep);border-bottom:1px solid rgba(223,191,138,.2);padding:1.25rem 1.5rem;flex-direction:column;gap:1rem;z-index:49}
  .nc-drawer.open{display:flex}
  .nc-drawer a{color:var(--nc-cream);font-size:1rem;font-weight:500;padding:.35rem 0;border-bottom:1px solid rgba(233,234,218,.08)}
  .nc-drawer button{align-self:flex-start}

  /* Hero */
  .nc-hero{position:relative;height:100vh;min-height:640px;width:100%;overflow:hidden;background:var(--nc-forest-deep)}
  .nc-hero-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.62;animation:ncZoom 24s ease-in-out infinite alternate}
  @keyframes ncZoom{0%{transform:scale(1)}100%{transform:scale(1.08)}}
  .nc-hero-scrim{position:absolute;inset:0;background:linear-gradient(to bottom,rgba(22,53,45,.42),rgba(22,53,45,.15) 45%,var(--nc-forest-deep))}
  .nc-hero-inner{position:relative;z-index:10;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:6rem 1.5rem 2rem}
  .nc-hero h1{font-family:var(--font-cirka);font-size:clamp(2rem,4.4vw,3.35rem);font-weight:700;line-height:1.12;letter-spacing:-.01em;color:var(--nc-cream);max-width:60rem;margin-bottom:1rem;text-wrap:balance}
  .nc-hero-sub{max-width:42rem;font-size:1rem;color:rgba(233,234,218,.82);margin-bottom:.5rem}
  .nc-hero-tag{font-size:.95rem;font-weight:500;color:rgba(233,234,218,.92);margin-bottom:2rem;letter-spacing:.04em}
  .nc-hero-btn{display:inline-flex;align-items:center;justify-content:center;padding:.7rem 1.75rem;border-radius:.375rem;background:transparent;border:2px solid rgba(233,234,218,.35);color:var(--nc-cream);font-size:.875rem;font-weight:500;transition:all .25s ease}
  .nc-hero-btn:hover{background:var(--nc-forest-bright);border-color:var(--nc-forest-bright)}

  /* Reveal */
  .nc-fade{opacity:0;transform:translateY(32px);transition:opacity .85s ease,transform .85s cubic-bezier(.16,1,.3,1)}
  .nc-fade.is-in{opacity:1;transform:translateY(0)}

  /* Brand Story */
  .nc-story{background:var(--nc-cream);padding:4.5rem 1.5rem 5rem}
  .nc-story-grid{display:grid;grid-template-columns:1fr 1fr;gap:4rem 6rem;align-items:center}
  .nc-script-em{font-family:var(--font-script);font-size:2.2rem;color:var(--nc-forest-bright);line-height:1.1;margin-bottom:.5rem}
  .nc-story h2{font-family:var(--font-cirka);font-size:clamp(2.25rem,4.6vw,3.75rem);font-weight:700;line-height:1.08;color:var(--nc-forest-deep);margin-bottom:1.25rem}
  .nc-story p{font-size:1.08rem;line-height:1.7;color:rgba(22,53,45,.82)}
  .nc-story-img-wrap{position:relative;overflow:hidden;border-radius:.5rem;box-shadow:0 20px 50px -25px rgba(22,53,45,.35)}
  .nc-story-img{width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform .7s ease}
  .nc-story-img-wrap:hover .nc-story-img{transform:scale(1.04)}

  /* Services */
  .nc-services{background:var(--nc-forest-deep);padding:5rem 1.5rem 6rem}
  .nc-sec-head{text-align:center;margin-bottom:4.5rem}
  .nc-script-gold{font-family:var(--font-script);font-size:2.25rem;color:var(--nc-gold);line-height:1.15;margin-bottom:.75rem}
  .nc-sec-h2-light{font-family:var(--font-cirka);font-size:clamp(2rem,3.6vw,3.15rem);font-weight:700;line-height:1.15;color:var(--nc-cream);max-width:48rem;margin:0 auto;text-wrap:balance}
  .nc-sec-h2-dark{font-family:var(--font-cirka);font-size:clamp(2rem,3.6vw,3.15rem);font-weight:700;line-height:1.15;color:var(--nc-forest-deep);max-width:48rem;margin:0 auto;text-wrap:balance}
  .nc-srv-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2rem}
  .nc-srv-card{position:relative;overflow:hidden;border-radius:.125rem;border:1px solid rgba(233,234,218,.1);background:rgba(0,87,68,.3);padding:2.25rem;transition:border-color .4s ease,background .4s ease,transform .4s ease}
  .nc-srv-card:hover{border-color:rgba(223,191,138,.55);background:rgba(0,87,68,.5);transform:translateY(-4px)}
  .nc-srv-orb{position:absolute;right:0;top:0;width:5rem;height:5rem;border-radius:50%;background:rgba(223,191,138,.12);transform:translate(2.5rem,-2.5rem);transition:transform .5s ease;pointer-events:none}
  html[dir="rtl"] .nc-srv-orb{right:auto;left:0;transform:translate(-2.5rem,-2.5rem)}
  .nc-srv-card:hover .nc-srv-orb{transform:translate(1.25rem,-1.25rem)}
  html[dir="rtl"] .nc-srv-card:hover .nc-srv-orb{transform:translate(-1.25rem,-1.25rem)}
  .nc-srv-icon{color:var(--nc-gold);margin-bottom:1.5rem;display:inline-flex}
  .nc-srv-card h3{font-family:var(--font-cirka);font-size:1.5rem;font-weight:700;color:var(--nc-cream);margin-bottom:.75rem}
  .nc-srv-card p{font-size:1rem;line-height:1.65;color:rgba(233,234,218,.72);margin-bottom:1.75rem}
  .nc-gold-btn{display:inline-flex;align-items:center;justify-content:center;border-radius:.125rem;border:1px solid rgba(223,191,138,.32);background:rgba(223,191,138,.1);padding:.75rem 1.5rem;font-size:.875rem;font-weight:500;color:var(--nc-gold);transition:all .3s ease}
  .nc-gold-btn:hover{border-color:var(--nc-gold);background:var(--nc-gold);color:var(--nc-forest-deep)}

  /* Curated Collection */
  .nc-collection{background:var(--nc-forest-deep);padding:2rem 1.5rem 6rem}
  .nc-masterpieces{display:grid;gap:4.5rem}
  .nc-mp-card{position:relative;margin:0 auto;width:85%;aspect-ratio:16/9;overflow:hidden;border-radius:.125rem;background:var(--nc-forest-bright)}
  .nc-mp-card img{width:100%;height:100%;object-fit:cover;transition:transform .7s ease}
  .nc-mp-card:hover img{transform:scale(1.05)}
  .nc-mp-scrim{position:absolute;inset:0;background:linear-gradient(to top,var(--nc-forest-deep),rgba(22,53,45,.38) 50%,transparent);opacity:.82;transition:opacity .5s ease}
  .nc-mp-card:hover .nc-mp-scrim{opacity:.64}
  .nc-mp-content{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;padding:2.75rem}
  .nc-mp-text{transition:transform .5s ease}
  .nc-mp-card:hover .nc-mp-text{transform:translateY(-8px)}
  .nc-mp-content h3{font-family:var(--font-cirka);font-size:clamp(1.6rem,3.4vw,3rem);font-weight:700;color:var(--nc-cream);margin-bottom:.75rem}
  .nc-mp-content p{max-width:36rem;font-size:1.05rem;line-height:1.6;color:rgba(233,234,218,.84)}

  /* Why Us (2x2 Grid with hairline emerald edge matching live site) */
  .nc-why{background:var(--nc-cream);padding:5rem 1.5rem 3.5rem}
  .nc-why-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:2rem}
  .nc-why-card{position:relative;border-left:2px solid var(--nc-forest-bright);background:rgba(255,255,255,.45);padding:2rem 2.25rem;transition:all .3s ease}
  html[dir="rtl"] .nc-why-card{border-left:0;border-right:2px solid var(--nc-forest-bright)}
  .nc-why-card:hover{background:rgba(255,255,255,.72);transform:translateY(-4px) scale(1.015);box-shadow:0 12px 30px -12px rgba(22,53,45,.18)}
  .nc-why-num{font-family:var(--font-cirka);font-size:3.25rem;font-weight:700;color:rgba(0,87,68,.22);line-height:1;margin-bottom:1rem;transition:transform .3s ease;display:inline-block}
  .nc-why-card:hover .nc-why-num{transform:scale(1.1)}
  .nc-why-card h3{font-family:var(--font-cirka);font-size:clamp(1.4rem,2.3vw,1.9rem);font-weight:700;color:var(--nc-forest-deep);line-height:1.25}

  /* Dual Giant Opposing Marquee */
  .nc-marquee-sec{background:var(--nc-cream);padding:5.5rem 0 6.5rem;overflow:hidden}
  .nc-mq-row{overflow:hidden;white-space:nowrap;padding:.35rem 0}
  .nc-mq-track{display:inline-flex;align-items:center;animation:ncMarquee 32s linear infinite}
  .nc-mq-track.rev{animation-name:ncMarqueeRev}
  .nc-mq-track:hover{animation-play-state:paused}
  .nc-mq-track span{font-family:var(--font-cirka);font-size:clamp(2.8rem,6.5vw,5.75rem);font-weight:700;margin:0 2.75rem;line-height:1.08;letter-spacing:.01em}
  .nc-mq-ghost span{color:rgba(22,53,45,.11)}
  .nc-mq-solid span{color:var(--nc-forest-deep)}
  @keyframes ncMarquee{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
  @keyframes ncMarqueeRev{0%{transform:translateX(-50%)}100%{transform:translateX(0)}}

  /* Our Promise Full-Screen Band */
  .nc-promise{position:relative;min-height:92vh;overflow:hidden;background:var(--nc-forest-deep);display:flex;align-items:center}
  .nc-promise-bg{position:absolute;inset:-10%;background-size:cover;background-position:center;will-change:transform}
  .nc-promise-scrim{position:absolute;inset:0;background:linear-gradient(to bottom,rgba(22,53,45,.82),rgba(22,53,45,.62),rgba(22,53,45,.92))}
  .nc-promise-inner{position:relative;z-index:2;padding:7rem 1.5rem;width:100%}
  .nc-promise-box{max-width:48rem}
  .nc-promise h2{font-family:var(--font-cirka);font-size:clamp(2.2rem,4.5vw,3.75rem);font-weight:700;line-height:1.12;color:var(--nc-cream);margin-bottom:1.5rem}
  .nc-promise p{max-width:34rem;font-size:1.125rem;line-height:1.7;color:rgba(233,234,218,.82);margin-bottom:2.5rem}
  .nc-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,18rem));gap:2rem}
  .nc-kpi-val{font-family:var(--font-cirka);font-size:clamp(2.4rem,4vw,3.25rem);font-weight:700;color:var(--nc-gold);line-height:1}
  .nc-kpi-lbl{margin-top:.5rem;font-size:.82rem;text-transform:uppercase;letter-spacing:.14em;color:rgba(233,234,218,.68)}

  /* The Process + Emerald Banner */
  .nc-process{background:var(--nc-forest-deep);padding:4.5rem 1.5rem 5rem}
  .nc-steps-row{display:grid;grid-template-columns:repeat(4,1fr);gap:2rem;margin-bottom:4rem}
  .nc-step{text-align:center}
  .nc-step-icon{display:flex;justify-content:center;color:var(--nc-gold);margin-bottom:1rem}
  .nc-step-lbl{font-size:1rem;font-weight:500;color:var(--nc-cream)}
  .nc-cta-banner{position:relative;border-radius:.125rem;overflow:hidden;padding:4rem 2rem;text-align:center;background:var(--nc-forest-bright)}
  .nc-cta-banner-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.22}
  .nc-cta-banner-ov{position:absolute;inset:0;background:rgba(0,87,68,.78)}
  .nc-cta-banner-in{position:relative;z-index:2;max-width:46rem;margin:0 auto}
  .nc-cta-banner h3{font-family:var(--font-cirka);font-size:clamp(1.75rem,3.4vw,2.5rem);font-weight:700;color:var(--nc-cream);margin-bottom:1rem}
  .nc-cta-banner p{font-size:1.08rem;color:rgba(233,234,218,.84);margin-bottom:1.75rem}
  .nc-dd-wrap{position:relative;display:inline-block}
  .nc-dd-trigger{display:inline-flex;align-items:center;gap:.55rem;border:2px solid var(--nc-cream);background:transparent;color:var(--nc-cream);padding:.75rem 1.65rem;font-size:.95rem;font-weight:500;transition:all .25s ease}
  .nc-dd-trigger:hover{background:var(--nc-cream);color:var(--nc-forest-bright)}
  .nc-dd-menu{display:none;position:absolute;left:50%;transform:translateX(-50%);bottom:calc(100% + .6rem);min-width:230px;background:var(--nc-cream);color:var(--nc-forest-deep);border:1px solid rgba(22,53,45,.2);border-radius:.25rem;box-shadow:0 18px 40px -12px rgba(0,0,0,.45);overflow:hidden;z-index:30}
  .nc-dd-menu.open{display:block}
  .nc-dd-menu button{display:block;width:100%;text-align:start;background:transparent;border:0;border-bottom:1px solid rgba(22,53,45,.08);padding:.8rem 1.1rem;font-size:.92rem;font-weight:500;color:var(--nc-forest-deep);transition:background .2s}
  .nc-dd-menu button:last-child{border-bottom:0}
  .nc-dd-menu button:hover{background:var(--nc-forest-bright);color:var(--nc-cream)}

  /* Heritage Vertical Timeline */
  .nc-heritage{background:var(--nc-cream);padding:5.5rem 1.5rem 6rem;overflow:hidden}
  .nc-tl{position:relative}
  .nc-tl-line{position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(22,53,45,.12);transform:translateX(-50%)}
  .nc-tl-fill{position:absolute;top:0;left:0;width:100%;height:0;background:var(--nc-forest-bright);transition:height .25s linear}
  .nc-tl-items{display:grid;gap:5.5rem}
  .nc-tl-item{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:4rem;align-items:center}
  .nc-tl-text{padding-right:3.5rem;text-align:right}
  html[dir="rtl"] .nc-tl-text{padding-right:0;padding-left:3.5rem;text-align:left}
  .nc-tl-item.alt .nc-tl-text{order:2;padding-right:0;padding-left:3.5rem;text-align:left}
  html[dir="rtl"] .nc-tl-item.alt .nc-tl-text{padding-left:0;padding-right:3.5rem;text-align:right}
  .nc-tl-item.alt .nc-tl-media{order:1}
  .nc-era-badge{display:inline-block;border-radius:.125rem;padding:.45rem 1rem;font-size:.82rem;font-weight:600;text-transform:uppercase;letter-spacing:.14em;background:rgba(22,53,45,.1);color:var(--nc-forest-deep);margin-bottom:1rem}
  .nc-tl-text h3{font-family:var(--font-cirka);font-size:clamp(1.5rem,2.4vw,2rem);font-weight:700;color:var(--nc-forest-deep);margin-bottom:.75rem}
  .nc-tl-text p{font-size:1.05rem;line-height:1.68;color:rgba(22,53,45,.74)}
  .nc-tl-media{overflow:hidden;border-radius:.125rem;box-shadow:0 16px 36px -18px rgba(22,53,45,.32);position:relative}
  .nc-tl-media img{width:100%;height:19.5rem;object-fit:cover;transition:transform .7s ease}
  .nc-tl-media:hover img{transform:scale(1.08)}
  .nc-tl-media::after{content:'';position:absolute;inset:0;background:rgba(22,53,45,.18);transition:opacity .3s ease;pointer-events:none}
  .nc-tl-media:hover::after{opacity:0}
  .nc-tl-dot{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:1.4rem;height:1.4rem;border-radius:50%;background:rgba(22,53,45,.3);display:flex;align-items:center;justify-content:center;z-index:3}
  .nc-tl-dot::after{content:'';width:.5rem;height:.5rem;border-radius:50%;background:var(--nc-cream)}
  .nc-tl-item.active .nc-tl-dot{background:var(--nc-forest-bright);transform:translate(-50%,-50%) scale(1.18)}
  .nc-tl-item.active .nc-tl-dot::before{content:'';position:absolute;inset:0;border-radius:50%;background:rgba(0,87,68,.45);animation:ncPing 2s cubic-bezier(0,0,.2,1) infinite}
  @keyframes ncPing{75%,100%{transform:scale(2.1);opacity:0}}

  /* Newsletter Billboard */
  .nc-billboard{position:relative;width:100%;overflow:hidden;min-height:220px;height:clamp(220px,28vw,380px);background:var(--nc-forest-deep)}
  .nc-billboard img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 60%;filter:brightness(.58) saturate(.9)}
  .nc-billboard-ov{position:absolute;inset:0;background:linear-gradient(90deg,rgba(22,53,45,.86) 0%,rgba(22,53,45,.35) 55%,rgba(22,53,45,.2) 100%)}
  html[dir="rtl"] .nc-billboard-ov{background:linear-gradient(270deg,rgba(22,53,45,.86) 0%,rgba(22,53,45,.35) 55%,rgba(22,53,45,.2) 100%)}
  .nc-billboard-cta{position:absolute;left:3rem;top:50%;transform:translateY(-50%);z-index:2}
  html[dir="rtl"] .nc-billboard-cta{left:auto;right:3rem}
  .nc-bill-btn{display:inline-block;border-radius:.5rem;border:2px solid rgba(255,255,255,.85);background:rgba(255,255,255,.1);backdrop-filter:blur(6px);padding:1rem 2rem;font-size:1.1rem;font-weight:600;color:#fff;transition:all .3s ease}
  .nc-bill-btn:hover{background:rgba(255,255,255,.22);border-color:#fff;transform:scale(1.04)}

  /* Olive Gradient Footer (Exact live gradient) */
  .nc-footer{background:linear-gradient(to bottom,#6b7d53,#758660,#44523a);padding:2.5rem 1.5rem 1.5rem;color:var(--nc-cream)}
  .nc-foot-top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2.5rem}
  .nc-foot-brand{max-width:22rem}
  .nc-foot-brand-row{display:flex;align-items:center;gap:.65rem;margin-bottom:.85rem}
  .nc-foot-brand p{font-size:.95rem;line-height:1.65;color:rgba(233,234,218,.82)}
  .nc-foot-cols{display:flex;gap:3.5rem;flex-wrap:wrap}
  .nc-foot-cols h4{font-family:var(--font-cirka);font-size:1.125rem;font-weight:700;color:var(--nc-cream);margin-bottom:.65rem}
  .nc-foot-cols ul{list-style:none;display:grid;gap:.45rem}
  .nc-foot-cols a,.nc-foot-cols button{background:none;border:0;padding:0;font-size:.92rem;color:rgba(233,234,218,.78);transition:color .2s;text-align:start}
  .nc-foot-cols a:hover,.nc-foot-cols button:hover{color:var(--nc-gold)}
  .nc-foot-bot{margin-top:2rem;border-top:1px solid rgba(233,234,218,.22);padding-top:1rem;text-align:center;font-size:.875rem;color:#fff}

  /* Modals */
  .nc-modal-ov{position:fixed;inset:0;z-index:100;background:rgba(10,24,20,.82);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:1.25rem}
  .nc-modal-ov.open{display:flex}
  .nc-modal{width:min(480px,100%);background:var(--nc-forest-deep);border:1px solid rgba(223,191,138,.45);border-radius:.5rem;padding:2rem;color:var(--nc-cream);box-shadow:0 24px 60px rgba(0,0,0,.45)}
  .nc-modal-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem}
  .nc-modal-head h3{font-family:var(--font-cirka);font-size:1.5rem;color:var(--nc-gold)}
  .nc-close{width:34px;height:34px;border-radius:.375rem;border:1px solid rgba(223,191,138,.35);background:transparent;color:var(--nc-cream);font-size:1.25rem;line-height:1}
  .nc-form{display:flex;flex-direction:column;gap:.85rem}
  .nc-input{padding:.75rem .95rem;border-radius:.25rem;border:1px solid rgba(223,191,138,.28);background:#102922;color:#fff;font-size:.92rem;font-family:inherit}
  .nc-input:focus{outline:none;border-color:var(--nc-gold)}
  .nc-topic{background:rgba(0,87,68,.38);color:var(--nc-gold);font-weight:600}
  .nc-submit{padding:.85rem;border-radius:.25rem;border:0;background:var(--nc-gold);color:var(--nc-forest-deep);font-weight:700;font-size:.95rem;transition:opacity .2s}
  .nc-submit:hover{opacity:.92}
  .nc-ok{display:none;padding:.75rem;border-radius:.25rem;border:1px solid var(--nc-gold);background:rgba(223,191,138,.12);color:var(--nc-gold);font-size:.88rem;text-align:center}

  @media(max-width:960px){
    .nc-links{display:none}
    .nc-burger{display:inline-flex}
    .nc-story-grid,.nc-srv-grid,.nc-why-grid{grid-template-columns:1fr}
    .nc-mp-card{width:100%}
    .nc-steps-row{grid-template-columns:repeat(2,1fr)}
    .nc-tl-line{left:.75rem;transform:none}
    html[dir="rtl"] .nc-tl-line{left:auto;right:.75rem}
    .nc-tl-item{grid-template-columns:1fr;gap:1.25rem;padding-left:2.75rem}
    html[dir="rtl"] .nc-tl-item{padding-left:0;padding-right:2.75rem}
    .nc-tl-text,.nc-tl-item.alt .nc-tl-text{order:1;padding:0;text-align:start}
    .nc-tl-media,.nc-tl-item.alt .nc-tl-media{order:2}
    .nc-tl-dot{left:.75rem;top:1rem}
    html[dir="rtl"] .nc-tl-dot{left:auto;right:.75rem}
    .nc-billboard-cta{left:1.25rem}
    html[dir="rtl"] .nc-billboard-cta{left:auto;right:1.25rem}
    .nc-bill-btn{padding:.75rem 1.25rem;font-size:.92rem}
  }
  @media(max-width:600px){
    .nc-kpis{grid-template-columns:1fr 1fr;gap:1.25rem}
    .nc-steps-row{grid-template-columns:1fr 1fr;gap:1.25rem}
    .nc-mp-content{padding:1.5rem}
    .nc-foot-cols{gap:2rem}
  }
</style>
</head>
<body>
  <nav id="ncNav" class="nc-nav">
    <div class="container">
      <div class="nc-nav-inner">
        <a href="#top" class="nc-logo">
          <span class="nc-logo-mark">NC</span>
          <span data-i18n="brand">${brandEN}</span>
        </a>
        <div class="nc-links">
          <a href="#brand-story" data-i18n="navStory">The Story</a>
          <a href="#process" data-i18n="navProcess">The Process</a>
          <a href="#services" data-i18n="navServices">Services</a>
          <a href="#heritage" data-i18n="navArticles">Articles</a>
          <a href="#contact" data-open-inquiry="General Inquiry" data-i18n="navInquiry">Inquiry</a>
          <button type="button" id="ncLangBtn" class="nc-lang-btn" data-i18n="langToggle">العربية</button>
        </div>
        <button type="button" id="ncBurger" class="nc-burger" aria-label="Menu">
          <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
        </button>
      </div>
    </div>
  </nav>
  <div id="ncDrawer" class="nc-drawer">
    <a href="#brand-story" data-i18n="navStory">The Story</a>
    <a href="#process" data-i18n="navProcess">The Process</a>
    <a href="#services" data-i18n="navServices">Services</a>
    <a href="#heritage" data-i18n="navArticles">Articles</a>
    <a href="#contact" data-open-inquiry="General Inquiry" data-i18n="navInquiry">Inquiry</a>
    <button type="button" id="ncLangBtnM" class="nc-lang-btn" data-i18n="langToggle">العربية</button>
  </div>

  <main id="top">
    <!-- 2. Full-Screen Hero -->
    <section class="nc-hero">
      <img class="nc-hero-bg" src="${heroImg}" alt="${brandEN}" />
      <div class="nc-hero-scrim"></div>
      <div class="nc-hero-inner">
        <h1 data-i18n="heroH1">The future statement lives in the past</h1>
        <p class="nc-hero-sub" data-i18n="heroSub">Online classic car dealership${city ? ' based in ' + city : ''}</p>
        <p class="nc-hero-tag" data-i18n="heroTag">Buy . Sell . Sourcing</p>
        <button type="button" class="nc-hero-btn" data-open-inquiry="General Inquiry" data-i18n="heroCta">Send Inquiry</button>
      </div>
    </section>

    <!-- 3. Brand Story -->
    <section id="brand-story" class="nc-story">
      <div class="container-sm nc-story-grid nc-fade">
        <div>
          <div class="nc-script-em" data-i18n="storyEye">The Story</div>
          <h2 data-i18n="storyH2">Future is past forward</h2>
          <p data-i18n="storyP"></p>
        </div>
        <div class="nc-story-img-wrap">
          <img class="nc-story-img" src="${heroImg}" alt="${brandEN}" />
        </div>
      </div>
    </section>

    <!-- 4. Services -->
    <section id="services" class="nc-services">
      <div class="container">
        <div class="nc-sec-head nc-fade">
          <div class="nc-script-gold" data-i18n="srvEye">Services</div>
          <h2 class="nc-sec-h2-light" data-i18n="srvH2">Beyond Ordinary Dealerships</h2>
        </div>
        <div class="nc-srv-grid">
          <div class="nc-srv-card nc-fade">
            <div class="nc-srv-orb"></div>
            <div class="nc-srv-icon"><svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg></div>
            <h3 data-i18n="b1t">Buy</h3>
            <p data-i18n="b1d"></p>
            <button type="button" class="nc-gold-btn" data-open-inquiry="Buy a Classic Car" data-i18n="b1c">Explore Collection</button>
          </div>
          <div class="nc-srv-card nc-fade">
            <div class="nc-srv-orb"></div>
            <div class="nc-srv-icon"><svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div>
            <h3 data-i18n="b2t">Sell</h3>
            <p data-i18n="b2d"></p>
            <button type="button" class="nc-gold-btn" data-open-inquiry="Sell Your Car" data-i18n="b2c">Sell Your Car</button>
          </div>
          <div class="nc-srv-card nc-fade">
            <div class="nc-srv-orb"></div>
            <div class="nc-srv-icon"><svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg></div>
            <h3 data-i18n="b3t">Sourcing</h3>
            <p data-i18n="b3d"></p>
            <button type="button" class="nc-gold-btn" data-open-inquiry="Request Private Sourcing" data-i18n="b3c">Request Sourcing</button>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. Curated Collection -->
    <section class="nc-collection">
      <div class="container">
        <div class="nc-sec-head nc-fade">
          <div class="nc-script-gold" data-i18n="colEye">Curated Collection</div>
          <h2 class="nc-sec-h2-light" data-i18n="colH2">Automotive Masterpieces</h2>
        </div>
        <div class="nc-masterpieces">
          <div class="nc-mp-card nc-fade">
            <img src="${heroImg}" alt="Refined Elegance" />
            <div class="nc-mp-scrim"></div>
            <div class="nc-mp-content">
              <div class="nc-mp-text">
                <h3 data-i18n="m1t">Refined Elegance</h3>
                <p data-i18n="m1d"></p>
              </div>
            </div>
          </div>
          <div class="nc-mp-card nc-fade">
            <img src="/stock/boutique-showroom.webp" alt="Heritage Craftsmanship" />
            <div class="nc-mp-scrim"></div>
            <div class="nc-mp-content">
              <div class="nc-mp-text">
                <h3 data-i18n="m2t">Heritage Craftsmanship</h3>
                <p data-i18n="m2d"></p>
              </div>
            </div>
          </div>
          <div class="nc-mp-card nc-fade">
            <img src="/stock/sig-advisory.webp" alt="Exclusive Heritage" />
            <div class="nc-mp-scrim"></div>
            <div class="nc-mp-content">
              <div class="nc-mp-text">
                <h3 data-i18n="m3t">Exclusive Heritage</h3>
                <p data-i18n="m3d"></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. Our Commitment / Why Us -->
    <section class="nc-why">
      <div class="container">
        <div class="nc-sec-head nc-fade">
          <div class="nc-script-em" data-i18n="whyEye">Our Commitment</div>
          <h2 class="nc-sec-h2-dark" data-i18n="whyH2">Why ${brandEN}</h2>
        </div>
        <div class="nc-why-grid">
          <div class="nc-why-card nc-fade"><div class="nc-why-num">01</div><h3 data-i18n="w1t">Built for collectors, not traders</h3></div>
          <div class="nc-why-card nc-fade"><div class="nc-why-num">02</div><h3 data-i18n="w2t">Focus on long-term value</h3></div>
          <div class="nc-why-card nc-fade"><div class="nc-why-num">03</div><h3 data-i18n="w3t">Respect for heritage and design</h3></div>
          <div class="nc-why-card nc-fade"><div class="nc-why-num">04</div><h3 data-i18n="w4t">Clear process from start to finish</h3></div>
        </div>
      </div>
    </section>

    <!-- 7. Dual Giant Opposing Marquee -->
    <section class="nc-marquee-sec">
      <div class="nc-mq-row">
        <div class="nc-mq-track nc-mq-ghost">
          <span data-i18n="mq1">TIMELESS ELEGANCE</span><span data-i18n="mq2">AUTOMOTIVE HERITAGE</span><span data-i18n="mq3">DRIVING PASSION</span><span data-i18n="mq4">REFINED CRAFTSMANSHIP</span><span data-i18n="mq5">CURATED EXCELLENCE</span><span data-i18n="mq6">LEGACY PRESERVED</span>
          <span data-i18n="mq1">TIMELESS ELEGANCE</span><span data-i18n="mq2">AUTOMOTIVE HERITAGE</span><span data-i18n="mq3">DRIVING PASSION</span><span data-i18n="mq4">REFINED CRAFTSMANSHIP</span><span data-i18n="mq5">CURATED EXCELLENCE</span><span data-i18n="mq6">LEGACY PRESERVED</span>
        </div>
      </div>
      <div class="nc-mq-row">
        <div class="nc-mq-track rev nc-mq-solid">
          <span data-i18n="mq1">TIMELESS ELEGANCE</span><span data-i18n="mq2">AUTOMOTIVE HERITAGE</span><span data-i18n="mq3">DRIVING PASSION</span><span data-i18n="mq4">REFINED CRAFTSMANSHIP</span><span data-i18n="mq5">CURATED EXCELLENCE</span><span data-i18n="mq6">LEGACY PRESERVED</span>
          <span data-i18n="mq1">TIMELESS ELEGANCE</span><span data-i18n="mq2">AUTOMOTIVE HERITAGE</span><span data-i18n="mq3">DRIVING PASSION</span><span data-i18n="mq4">REFINED CRAFTSMANSHIP</span><span data-i18n="mq5">CURATED EXCELLENCE</span><span data-i18n="mq6">LEGACY PRESERVED</span>
        </div>
      </div>
    </section>

    <!-- 8. Our Promise Full-Screen Parallax Band -->
    <section class="nc-promise">
      <div id="ncParallax" class="nc-promise-bg" style="background-image:url('${heroImg}')"></div>
      <div class="nc-promise-scrim"></div>
      <div class="container nc-promise-inner">
        <div class="nc-promise-box nc-fade">
          <div class="nc-script-gold" data-i18n="promEye">Our Promise</div>
          <h2 data-i18n="promH2">Where every car transaction is clear, safe, and transparent.</h2>
          <p data-i18n="promP"></p>
          <div class="nc-kpis">
            <div><div class="nc-kpi-val" data-i18n="pk1v">500+</div><div class="nc-kpi-lbl" data-i18n="pk1l">Cars Curated</div></div>
            <div><div class="nc-kpi-val" data-i18n="pk2v">100%</div><div class="nc-kpi-lbl" data-i18n="pk2l">Authenticity Verified</div></div>
          </div>
        </div>
      </div>
    </section>

    <!-- 9. The Process + Emerald CTA Banner -->
    <section id="process" class="nc-process">
      <div class="container">
        <div class="nc-sec-head nc-fade">
          <div class="nc-script-gold" data-i18n="procEye">The Process</div>
          <h2 class="nc-sec-h2-light" data-i18n="procH2">Where owning, selling, or sourcing a car stays clear from start to finish</h2>
        </div>
        <div class="nc-steps-row nc-fade">
          <div class="nc-step">
            <div class="nc-step-icon"><svg width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg></div>
            <div class="nc-step-lbl" data-i18n="ps1">Tell us your intent</div>
          </div>
          <div class="nc-step">
            <div class="nc-step-icon"><svg width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div>
            <div class="nc-step-lbl" data-i18n="ps2">Clear evaluation</div>
          </div>
          <div class="nc-step">
            <div class="nc-step-icon"><svg width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div>
            <div class="nc-step-lbl" data-i18n="ps3">Verified execution</div>
          </div>
          <div class="nc-step">
            <div class="nc-step-icon"><svg width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div>
            <div class="nc-step-lbl" data-i18n="ps4">Ownership Completion</div>
          </div>
        </div>
        <div class="nc-cta-banner nc-fade">
          <img class="nc-cta-banner-bg" src="/stock/sig-motors.webp" alt="" />
          <div class="nc-cta-banner-ov"></div>
          <div class="nc-cta-banner-in">
            <h3 data-i18n="ctaH3">Start your classic car process</h3>
            <p data-i18n="ctaP">Choose your path and share the details. We handle the rest with clarity.</p>
            <div class="nc-dd-wrap">
              <button type="button" id="ncDdBtn" class="nc-dd-trigger">
                <span data-i18n="chooseSrv">Choose service</span>
                <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
              </button>
              <div id="ncDdMenu" class="nc-dd-menu">
                <button type="button" data-open-inquiry="Buy a Classic Car" data-i18n="ddBuy">Buy a Classic Car</button>
                <button type="button" data-open-inquiry="Sell Your Car" data-i18n="ddSell">Sell Your Car</button>
                <button type="button" data-open-inquiry="Request Private Sourcing" data-i18n="ddSource">Request Private Sourcing</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 10. Our Heritage Vertical Timeline -->
    <section id="heritage" class="nc-heritage">
      <div class="container">
        <div class="nc-sec-head nc-fade">
          <div class="nc-script-em" data-i18n="herEye">Our Heritage</div>
          <h2 class="nc-sec-h2-dark" data-i18n="herH2">A Journey Through Time</h2>
        </div>
        <div id="ncTimeline" class="nc-tl">
          <div class="nc-tl-line"><div id="ncTlFill" class="nc-tl-fill"></div></div>
          <div class="nc-tl-items">
            <div class="nc-tl-item active nc-fade">
              <div class="nc-tl-text">
                <span class="nc-era-badge" data-i18n="e1d">1950s</span>
                <h3 data-i18n="e1t">The Golden Era Begins</h3>
                <p data-i18n="e1p"></p>
              </div>
              <div class="nc-tl-media"><img src="${heroImg}" alt="1950s Classic" /></div>
              <div class="nc-tl-dot"></div>
            </div>
            <div class="nc-tl-item alt nc-fade">
              <div class="nc-tl-text">
                <span class="nc-era-badge" data-i18n="e2d">1960s</span>
                <h3 data-i18n="e2t">The Age of Elegance</h3>
                <p data-i18n="e2p"></p>
              </div>
              <div class="nc-tl-media"><img src="/stock/boutique-showroom.webp" alt="1960s Classic" /></div>
              <div class="nc-tl-dot"></div>
            </div>
            <div class="nc-tl-item nc-fade">
              <div class="nc-tl-text">
                <span class="nc-era-badge" data-i18n="e3d">1970s</span>
                <h3 data-i18n="e3t">Performance Redefined</h3>
                <p data-i18n="e3p"></p>
              </div>
              <div class="nc-tl-media"><img src="/stock/sig-advisory.webp" alt="1970s Classic" /></div>
              <div class="nc-tl-dot"></div>
            </div>
            <div class="nc-tl-item alt nc-fade">
              <div class="nc-tl-text">
                <span class="nc-era-badge" data-i18n="e4d">Today</span>
                <h3 data-i18n="e4t">Preserving the Legacy</h3>
                <p data-i18n="e4p"></p>
              </div>
              <div class="nc-tl-media"><img src="/stock/consulting-office.webp" alt="Classic Collection Showroom" /></div>
              <div class="nc-tl-dot"></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 11. Billboard Newsletter Strip -->
    <section class="nc-billboard">
      <img src="${heroImg}" alt="Collector Newsletter" />
      <div class="nc-billboard-ov"></div>
      <div class="nc-billboard-cta">
        <button type="button" id="ncNewsOpen" class="nc-bill-btn" data-i18n="billCta">Subscribe to Newsletter</button>
      </div>
    </section>
  </main>

  <!-- 12. Olive Gradient Footer -->
  <footer id="contact" class="nc-footer">
    <div class="container">
      <div class="nc-foot-top">
        <div class="nc-foot-brand">
          <div class="nc-foot-brand-row">
            <span class="nc-logo-mark" style="border-color:var(--nc-cream);color:var(--nc-cream)">NC</span>
            <span class="font-cirka" style="font-size:1.35rem;font-weight:700;color:#fff" data-i18n="brand">${brandEN}</span>
          </div>
          <p data-i18n="footDesc"></p>
        </div>
        <div class="nc-foot-cols">
          <div>
            <h4 data-i18n="fExplore">Explore</h4>
            <ul>
              <li><a href="#heritage" data-i18n="fAbout">About</a></li>
              <li><a href="#services" data-i18n="fServices">Services</a></li>
            </ul>
          </div>
          <div>
            <h4 data-i18n="fRes">Resources</h4>
            <ul>
              <li><a href="#process" data-i18n="fGuide">Buyer's Guide</a></li>
              <li><a href="#heritage" data-i18n="fArticles">Articles</a></li>
              <li><button type="button" data-open-inquiry="General Inquiry" data-i18n="fContact">Contact</button></li>
            </ul>
          </div>
          <div>
            <h4 data-i18n="fConnect">Connect</h4>
            <ul>
              <li><a href="#contact" data-open-inquiry="Instagram / Direct Message" data-i18n="fInsta">Instagram</a></li>
            </ul>
          </div>
        </div>
      </div>
      <div class="nc-foot-bot">
        <p><span data-i18n="copyPre">© 2026 ${brandEN}. Developed By </span><strong style="color:#fff">SitePilot</strong></p>
      </div>
    </div>
  </footer>

  <!-- Inquiry Modal -->
  <div id="ncInquiryModal" class="nc-modal-ov">
    <div class="nc-modal">
      <div class="nc-modal-head">
        <h3 data-i18n="modalTitle">Send Inquiry</h3>
        <button type="button" id="ncCloseInquiry" class="nc-close" aria-label="Close">×</button>
      </div>
      <form id="ncInquiryForm" class="nc-form">
        <input type="text" id="ncTopic" class="nc-input nc-topic" readonly />
        <input type="text" required class="nc-input" data-ph="namePh" placeholder="Full Name" />
        <input type="text" required class="nc-input" data-ph="contactPh" placeholder="Email or Phone Number" />
        <textarea rows="3" required class="nc-input" data-ph="msgPh" placeholder="Marque, year, budget, or consignment details..."></textarea>
        <button type="submit" class="nc-submit" data-i18n="submitBtn">Submit Inquiry</button>
        <div id="ncInquiryOk" class="nc-ok"></div>
      </form>
    </div>
  </div>

  <!-- Newsletter Modal -->
  <div id="ncNewsModal" class="nc-modal-ov">
    <div class="nc-modal">
      <div class="nc-modal-head">
        <h3 data-i18n="newsTitle">Subscribe to Newsletter</h3>
        <button type="button" id="ncCloseNews" class="nc-close" aria-label="Close">×</button>
      </div>
      <p style="font-size:.92rem;color:rgba(233,234,218,.8);margin-bottom:1rem" data-i18n="newsSub"></p>
      <form id="ncNewsForm" class="nc-form">
        <input type="email" required class="nc-input" data-ph="newsPh" placeholder="Your email address" />
        <button type="submit" class="nc-submit" data-i18n="newsBtn">Subscribe</button>
        <div id="ncNewsOk" class="nc-ok"></div>
      </form>
    </div>
  </div>

  <!-- neoclassic-exact-v7 -->
  <script>
  (function(){
    var I18N = ${JSON.stringify(i18n)};
    var lang = 'en';
    function applyLang(next){
      lang = next;
      var d = I18N[lang] || I18N.en;
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      document.querySelectorAll('[data-i18n]').forEach(function(el){
        var k = el.getAttribute('data-i18n');
        if(d[k] !== undefined) el.textContent = d[k];
      });
      document.querySelectorAll('[data-ph]').forEach(function(el){
        var k = el.getAttribute('data-ph');
        if(d[k] !== undefined) el.setAttribute('placeholder', d[k]);
      });
      document.title = d.brand + (lang === 'ar' ? ' - سيارات كلاسيكية فاخرة' : ' - Luxury Classic Cars');
    }
    applyLang('en');

    function toggleLang(){ applyLang(lang === 'en' ? 'ar' : 'en'); }
    document.getElementById('ncLangBtn').onclick = toggleLang;
    document.getElementById('ncLangBtnM').onclick = function(){ toggleLang(); document.getElementById('ncDrawer').classList.remove('open'); };

    var burger = document.getElementById('ncBurger');
    var drawer = document.getElementById('ncDrawer');
    burger.onclick = function(){ drawer.classList.toggle('open'); };
    drawer.querySelectorAll('a').forEach(function(a){ a.onclick = function(){ drawer.classList.remove('open'); }; });

    var nav = document.getElementById('ncNav');
    var parallax = document.getElementById('ncParallax');
    var tl = document.getElementById('ncTimeline');
    var tlFill = document.getElementById('ncTlFill');
    var tlItems = document.querySelectorAll('.nc-tl-item');
    function onScroll(){
      nav.classList.toggle('scrolled', window.scrollY > 40);
      if(parallax){
        var rect = parallax.parentElement.getBoundingClientRect();
        var shift = Math.max(-45, Math.min(45, rect.top * -0.1));
        parallax.style.transform = 'translateY(' + shift + 'px)';
      }
      if(tl && tlFill){
        var tr = tl.getBoundingClientRect();
        var vh = window.innerHeight || 800;
        var prog = Math.max(0, Math.min(1, (vh * 0.65 - tr.top) / Math.max(1, tr.height)));
        tlFill.style.height = (prog * 100) + '%';
        tlItems.forEach(function(item){
          var ir = item.getBoundingClientRect();
          item.classList.toggle('active', ir.top < vh * 0.65);
        });
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold: 0.1 });
    document.querySelectorAll('.nc-fade').forEach(function(el){ io.observe(el); });

    // Choose service dropdown
    var ddBtn = document.getElementById('ncDdBtn');
    var ddMenu = document.getElementById('ncDdMenu');
    ddBtn.onclick = function(e){ e.stopPropagation(); ddMenu.classList.toggle('open'); };
    document.addEventListener('click', function(){ ddMenu.classList.remove('open'); });

    // Inquiry modal
    var m = document.getElementById('ncInquiryModal');
    var topic = document.getElementById('ncTopic');
    var ok = document.getElementById('ncInquiryOk');
    document.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('[data-open-inquiry]') : null;
      if(b){
        e.preventDefault();
        ddMenu.classList.remove('open');
        topic.value = b.getAttribute('data-open-inquiry') || 'General Inquiry';
        ok.style.display = 'none';
        m.classList.add('open');
      }
    });
    document.getElementById('ncCloseInquiry').onclick = function(){ m.classList.remove('open'); };
    m.onclick = function(e){ if(e.target === m) m.classList.remove('open'); };
    document.getElementById('ncInquiryForm').onsubmit = function(e){
      e.preventDefault();
      ok.textContent = (I18N[lang] || I18N.en).okMsg;
      ok.style.display = 'block';
      this.reset();
    };

    // Newsletter modal
    var nm = document.getElementById('ncNewsModal');
    var nok = document.getElementById('ncNewsOk');
    document.getElementById('ncNewsOpen').onclick = function(){ nok.style.display = 'none'; nm.classList.add('open'); };
    document.getElementById('ncCloseNews').onclick = function(){ nm.classList.remove('open'); };
    nm.onclick = function(e){ if(e.target === nm) nm.classList.remove('open'); };
    document.getElementById('ncNewsForm').onsubmit = function(e){
      e.preventDefault();
      nok.textContent = (I18N[lang] || I18N.en).newsOk;
      nok.style.display = 'block';
      this.reset();
    };
  })();
  </script>
</body>
</html>`;
}

