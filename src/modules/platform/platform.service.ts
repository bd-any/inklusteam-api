import { Injectable } from '@nestjs/common';

const physicsTopics = [
  {
    number: 16,
    title: 'Harakat va uning turlari',
    description: 'To‘g‘ri chiziqli, egri chiziqli va nisbiy harakatni tajriba orqali tushuntirish.',
    steamActivity: 'Telefon sensori yoki simulyator orqali tezlik-grafik kuzatuvi.',
    virtualLab: 'Harakat grafigi tahlili',
    inclusiveNotes: 'Grafiklar matnli tavsif va kontrast ranglar bilan beriladi.',
  },
  {
    number: 17,
    title: 'Kuch va uning turlari',
    description: 'Og‘irlik, ishqalanish, elastiklik va normal kuchlarni real vaziyatlarda ajratish.',
    steamActivity: 'Ko‘prik modeli uchun kuchlar diagrammasi.',
    virtualLab: 'Kuchlar balansi',
    inclusiveNotes: 'Kuch yo‘nalishlari katta piktogramma va klaviatura boshqaruvi bilan ishlanadi.',
  },
  {
    number: 18,
    title: 'Energiya va uning turlari',
    description: 'Kinetik, potensial, ichki va elektr energiyasini saqlanish g‘oyasi bilan bog‘lash.',
    steamActivity: 'Energiya almashinuvi xaritasi.',
    virtualLab: 'Energiya konvertori',
    inclusiveNotes: 'Murakkab formulalar bosqichma-bosqich va qisqa izohlar bilan ochiladi.',
  },
  {
    number: 19,
    title: 'Mexanik tebranishlar va to‘lqinlar',
    description: 'Amplituda, chastota, davr va to‘lqin uzunligini modellashtirish.',
    steamActivity: 'Sodda seysmograf yoki tovush to‘lqini loyihasi.',
    virtualLab: 'To‘lqin parametrlari',
    inclusiveNotes: 'Animatsiyalarni kamaytirish va statik kadrlar rejimi qo‘llab-quvvatlanadi.',
  },
  {
    number: 20,
    title: 'Statika va gidrostatika',
    description: 'Muvozanat, bosim, Arximed kuchi va suyuqliklarda kuch taqsimoti.',
    steamActivity: 'Suzuvchanlik bo‘yicha kichik muhandislik sinovi.',
    virtualLab: 'Gidrostatik bosim',
    inclusiveNotes: 'Hisoblashlar katta maydonli kiritish elementlari bilan beriladi.',
  },
  {
    number: 21,
    title: 'Moddaning agregat holatlari',
    description: 'Qattiq, suyuq, gaz va plazma holatlarining zarracha modeli.',
    steamActivity: 'Harorat o‘zgarishi uchun model chizmasi.',
    virtualLab: 'Zarrachalar modeli',
    inclusiveNotes: 'Matn, jadval va vizual model bir-birini to‘ldiradi.',
  },
  {
    number: 22,
    title: 'Suyuqliklarning sirt xossalari',
    description: 'Sirt tarangligi, kapillyarlik va namlanish hodisalarini kuzatish.',
    steamActivity: 'Kapillyar ko‘tarilish dizayn tajribasi.',
    virtualLab: 'Sirt tarangligi',
    inclusiveNotes: 'Mayda detallar kattalashtirilgan tasvir va yozma ko‘rsatma bilan beriladi.',
  },
  {
    number: 23,
    title: 'Elektr maydoni',
    description: 'Zaryadlar, maydon chiziqlari va potensial farqni modellashtirish.',
    steamActivity: 'Elektr maydon xaritasi.',
    virtualLab: 'Zaryadlar maydoni',
    inclusiveNotes: 'Rangga bog‘liq belgilar matn va shakl bilan takrorlanadi.',
  },
  {
    number: 24,
    title: 'Elektr toki va uning qonunlari',
    description: 'Tok kuchi, kuchlanish, qarshilik va Om qonuni asosida zanjir tahlili.',
    steamActivity: 'Sodda sensorli elektr zanjir loyihasi.',
    virtualLab: 'Om qonuni laboratoriyasi',
    inclusiveNotes: 'Zanjir elementlari yirik, klaviatura bilan boshqariladigan holatda ishlaydi.',
  },
  {
    number: 25,
    title: 'Magnit maydoni',
    description: 'Magnit chiziqlar, elektromagnit va tokning magnit ta’siri.',
    steamActivity: 'Elektromagnit prototipi uchun muhandislik topshirig‘i.',
    virtualLab: 'Elektromagnit kuch',
    inclusiveNotes: 'Harakatli effektlar yozma izoh va statik diagramma bilan qo‘llab-quvvatlanadi.',
  },
  {
    number: 26,
    title: 'Muqobil energiya manbalari',
    description: 'Quyosh, shamol va boshqa energiya manbalarining samaradorligini solishtirish.',
    steamActivity: 'Mini quyosh batareyasi yoki energiya audit loyihasi.',
    virtualLab: 'Quyosh batareyasi laboratoriyasi',
    inclusiveNotes: 'Natijalar jadval, grafik va og‘zaki bo‘lmagan refleksiya shakllarida topshiriladi.',
  },
  {
    number: 27,
    title: 'Geometrik optika',
    description: 'Yorug‘likning qaytishi, sinishi, linza va tasvir hosil bo‘lishi.',
    steamActivity: 'Optik asbob dizayni.',
    virtualLab: 'Linzaning optik kuchi',
    inclusiveNotes: 'Nur diagrammalari yuqori kontrast va bosqichli ko‘rsatmalar bilan beriladi.',
  },
  {
    number: 28,
    title: 'To‘lqin optikasi',
    description: 'Interferensiya, difraksiya va yorug‘likning to‘lqin xossalari.',
    steamActivity: 'Difraksiya panjarasi natijasini tahlil qilish.',
    virtualLab: 'Interferensiya chiziqlari',
    inclusiveNotes: 'Vizual naqshlar alternativ matnli tavsif bilan izohlanadi.',
  },
  {
    number: 29,
    title: 'Atom va yadro tuzilishi',
    description: 'Atom modeli, yadro tarkibi, izotop va radioaktivlik asoslari.',
    steamActivity: 'Atom modeli va xavfsizlik infografikasi.',
    virtualLab: 'Radiatsiya dozasi virtual tahlili',
    inclusiveNotes: 'Xavfsizlik matnlari soddalashtirilgan va takroriy eslatmalar bilan beriladi.',
  },
  {
    number: 30,
    title: 'Zanjir reaksiyalar',
    description: 'Yadro bo‘linishi, zanjir reaksiya shartlari va xavfsizlik konteksti.',
    steamActivity: 'Xavfsiz energiya tizimi bo‘yicha qaror xaritasi.',
    virtualLab: 'Zanjir reaksiya modeli',
    inclusiveNotes: 'Murakkab jarayonlar qisqa segmentlar va refleksiya savollari bilan bo‘linadi.',
  },
];

const virtualLabs = [
  {
    id: 'ohms-law',
    title: 'Om qonuni laboratoriyasi',
    purpose: 'Kuchlanish, tok kuchi va qarshilik orasidagi bog‘lanishni o‘lchash.',
    tools: ['Virtual voltmetr', 'Virtual ampermetr', 'Rezistor', 'Boshqariladigan manba'],
    adjustableParameters: ['Kuchlanish', 'Qarshilik', 'O‘lchash bosqichi'],
    instruction: [
      'Zanjir elementlarini ulang.',
      'Kuchlanishni bosqichma-bosqich o‘zgartiring.',
      'Tok kuchini jadvalga yozing.',
      'R = U / I natijasini solishtiring.',
    ],
    safetyNote: 'Real tajribada manba kuchlanishi va qizish xavfi o‘qituvchi nazoratida tekshiriladi.',
    inclusiveOptions: ['Yirik zanjir elementlari', 'Yozma ko‘rsatmalar', 'Klaviatura boshqaruvi'],
  },
  {
    id: 'lens-power',
    title: 'Linzaning optik kuchi laboratoriyasi',
    purpose: 'Fokus masofasi va optik kuchni tasvir hosil bo‘lishi orqali aniqlash.',
    tools: ['Yig‘uvchi linza', 'Ekran', 'Yorug‘lik manbai', 'Masofa shkalasi'],
    adjustableParameters: ['Obyekt masofasi', 'Linza fokusi', 'Ekran holati'],
    instruction: [
      'Obyekt va linza masofasini tanlang.',
      'Aniq tasvir paydo bo‘lguncha ekran holatini o‘zgartiring.',
      'Fokus masofasini hisoblang.',
      'Optik kuchni D = 1 / f orqali toping.',
    ],
    safetyNote: 'Kuchli yorug‘lik manbasiga to‘g‘ridan-to‘g‘ri qaramaslik kerak.',
    inclusiveOptions: ['Yuqori kontrast nur chiziqlari', 'Statik diagramma', 'Soddalashtirilgan rejim'],
  },
  {
    id: 'solar-battery',
    title: 'Quyosh batareyasi laboratoriyasi',
    purpose: 'Yoritilish burchagi va intensivlikning chiqish kuchlanishiga ta’sirini tahlil qilish.',
    tools: ['Quyosh paneli modeli', 'Luxmetr', 'Voltmeter', 'Yuklama rezistori'],
    adjustableParameters: ['Yoritilish burchagi', 'Yorug‘lik intensivligi', 'Yuklama'],
    instruction: [
      'Panel burchagini belgilang.',
      'Yoritishni o‘zgartirib kuchlanishni o‘lchang.',
      'Natijani grafikda ko‘rsating.',
      'Energiya samaradorligi bo‘yicha xulosa yozing.',
    ],
    safetyNote: 'Real panel bilan ishlaganda qisqa tutashuvdan saqlaning.',
    inclusiveOptions: ['Jadval bilan topshirish', 'Grafik uchun alternativ tavsif', 'Guruhli rol taqsimoti'],
  },
  {
    id: 'radiation-dose',
    title: 'Radiatsiya dozasi virtual tahlili',
    purpose: 'Masofa, vaqt va himoya qatlamining doza ko‘rsatkichiga ta’sirini ko‘rish.',
    tools: ['Virtual dozimetr', 'Masofa shkalasi', 'Himoya materiallari', 'Vaqt nazorati'],
    adjustableParameters: ['Masofa', 'Ekspozitsiya vaqti', 'Himoya qatlami'],
    instruction: [
      'Boshlang‘ich masofani belgilang.',
      'Himoya qatlamini tanlang.',
      'Doza ko‘rsatkichini qayd eting.',
      'Xavfsiz ish tartibi bo‘yicha tavsiya yozing.',
    ],
    safetyNote: 'Radiatsiya mavzusi faqat virtual yoki qat’iy xavfsiz manbalar bilan o‘rganiladi.',
    inclusiveOptions: ['Qisqa segmentlar', 'Xavfsizlik eslatmalari', 'Kam animatsiyali ko‘rinish'],
  },
];

const adaptationNeeds = [
  {
    need: 'visual',
    title: 'Ko‘rish ehtiyojlari',
    controls: ['Shrift o‘lchamini oshirish', 'Yuqori kontrast', 'Diagramma tavsifi'],
  },
  {
    need: 'hearing',
    title: 'Eshitish ehtiyojlari',
    controls: ['Yozma ko‘rsatma', 'Subtitr', 'Audio o‘rniga matnli refleksiya'],
  },
  {
    need: 'motor',
    title: 'Motor ehtiyojlari',
    controls: ['Klaviatura navigatsiyasi', 'Katta tugmalar', 'Bosqichni uzaytirish'],
  },
  {
    need: 'speech',
    title: 'Nutq ehtiyojlari',
    controls: ['Matnli javob', 'Belgilar orqali tanlash', 'Guruhda mos rol'],
  },
  {
    need: 'cognitive',
    title: 'Kognitiv ehtiyojlar',
    controls: ['Soddalashtirilgan interfeys', 'Qisqa segmentlar', 'Takroriy ko‘rsatma'],
  },
  {
    need: 'sensory',
    title: 'Sensor sezgirlik',
    controls: ['Kam animatsiya', 'Past shovqinli vizual', 'Tanaffus belgilari'],
  },
];

@Injectable()
export class PlatformService {
  getPhysicsTopics() {
    return physicsTopics;
  }

  getVirtualLabs() {
    return virtualLabs;
  }

  getInclusiveAdaptations() {
    return adaptationNeeds;
  }

  getPersonalMapTemplate() {
    return {
      sections: [
        'Learner need/profile',
        'Sensory channel',
        'Support level',
        'Academic-social development notes',
        'Collaborative role',
        'Monitoring indicators',
        'Progress dynamics',
        'Teacher/methodologist comments',
      ],
      monitoringIndicators: ['timeSpent', 'attempts', 'errors', 'helpUsage', 'fatigueNotes', 'reflectionNotes'],
      approvalFlow: 'Teacher and methodologist comments are required before final recommendations.',
    };
  }

  getReports() {
    return {
      available: [
        'Individual student progress',
        'Group progress',
        'Module results',
        'Short-interval monitoring',
        'Competence map',
        'AI activity logs',
      ],
      exports: {
        pdfReady: false,
        xlsxReady: false,
        message: 'Export buttons are prepared; file generation is enabled only where backend export exists.',
      },
    };
  }

  getKnowledgeBase() {
    return [
      {
        category: 'Physics materials',
        items: ['Second-semester topic map', 'Formula reference cards', 'Virtual lab instructions'],
      },
      {
        category: 'Inclusive methodology',
        items: ['UDL task variants', 'Nosology-based support notes', 'Accessible lab safety guide'],
      },
      {
        category: 'AI prompt templates',
        items: ['Micro-quiz generator', 'Rubric draft generator', 'Reflection question generator'],
      },
    ];
  }
}
