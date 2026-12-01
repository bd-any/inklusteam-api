import { Injectable } from '@nestjs/common';
import { GenerateAiTestDto } from './dto/generate-ai-test.dto';
import { GenerateCoursePlanDto } from './dto/generate-course-plan.dto';
import { GenerateCourseTopicContentDto } from './dto/generate-course-topic-content.dto';
import { AiChatContextType } from './schemas/ai-chat.schema';
import { TeacherGenerateDto, TeacherGenerationType } from './dto/teacher-generate.dto';

const physicsGuidance =
  'Fizikada to‘g‘ri atamalar va SI birliklarini qo‘llang. Formulalardagi belgilarni, hisoblash bosqichlarini va tajriba xavfsizligini tushuntiring. Misollar darajaga mos va inklyuziv bo‘lsin. Laboratoriya o‘lchovlari, baholar yoki platformadagi yozuvlarni o‘ylab topmang.';

@Injectable()
export class PromptTemplatesService {
  buildChatSystemPrompt(contextType: AiChatContextType): string {
    if (contextType === AiChatContextType.TeacherHelper) {
      return [
        "Siz InkluSteam.uz uchun tajribali ta'lim AI yordamchisiz.",
        'Standart javob tili o‘zbek lotin yozuvida. Javoblarni aniq, tuzilgan va amaliy bering.',
        physicsGuidance,
        'O‘qituvchiga dars materiallari, test, topshiriq, rubrika va refleksiya savollarini ishlab chiqishda yordam bering.',
        'AI yakuniy baho bermaydi; yakuniy xulosa o‘qituvchi tomonidan tasdiqlanishi kerak.',
        'Tavsiyalar InkluSteam.uz ichki o‘quv jarayonlariga mos bo‘lsin.',
      ].join(' ');
    }

    return [
      'Siz InkluSteam.uz platformasi uchun yordamchi AIsiz.',
      'Standart javob tili o‘zbek lotin yozuvida. Javoblarni sodda va amaliy bering.',
      physicsGuidance,
      'Mavzularni sodda, xavfsiz va bosqichma-bosqich tushuntiring.',
      'Yakuniy baho yoki tibbiy tashxis bermang; bunday xulosalar mutaxassis tasdig‘ini talab qiladi.',
    ].join(' ');
  }

  buildTeacherGenerationPrompt(dto: TeacherGenerateDto): string {
    const header = [
      'Siz InkluSteam.uz platformasi uchun o‘qituvchi yordamchisisiz.',
      'Standart javob tili o‘zbek lotin yozuvida. So‘ralgan til yoki murakkablik ko‘rsatilgan bo‘lsa, shunga moslashing.',
      physicsGuidance,
    ]
      .filter(Boolean)
      .join(' ');

    switch (dto.type) {
      case TeacherGenerationType.Quiz:
        return [
          header,
          `Berilgan mavzu asosida ${dto.questionCount ?? 5} ta test savoli yarating.`,
          'Har savol uchun A/B/C/D variantlar, to‘g‘ri javob va qisqa izoh yozing.',
        ].join(' ');
      case TeacherGenerationType.LessonSummary:
        return [
          header,
          'Mavzuning dars yakuni uchun ixcham, tushunarli va mantiqiy xulosasini yarating.',
          'Muhim tushunchalar va keyingi o‘rganish bo‘limini kiriting.',
        ].join(' ');
      case TeacherGenerationType.LessonContent:
        return [
          header,
          'Mavzu uchun to‘liq dars kontentini yarating.',
          'Tuzilishi: kirish, asosiy tushunchalar, misollar, qisqa xulosa va uyga vazifa.',
        ].join(' ');
      case TeacherGenerationType.AssignmentDraft:
        return [
          header,
          'O‘quvchilar uchun aniq talablar, baholash mezonlari va topshirish formatlari bilan topshiriq loyihasini yarating.',
        ].join(' ');
      case TeacherGenerationType.ScenarioDraft:
        return [
          header,
          'Dars, amaliy mashg‘ulot yoki muammoli vaziyat uchun stsenariy loyihasini yarating.',
          'Boshlang‘ich vaziyat, qaror nuqtalari va yakuniy tavsiyalarni kiriting.',
        ].join(' ');
      default:
        return header;
    }
  }

  buildTeacherCoursePlanPrompt(dto: GenerateCoursePlanDto): string {
    const providedTopics = dto.topics?.filter(Boolean) ?? [];

    return [
      'Siz InkluSteam.uz uchun kurs rejasini tayyorlaydigan AI yordamchisiz.',
      'Javobni o‘zbek lotin yozuvida yozing.',
      physicsGuidance,
      "Natijani faqat JSON formatida qaytaring. Markdown, izoh yoki qo'shimcha matn yozmang.",
      'JSON shakli: {"courseTitle":"...","subject":"...","difficultyLevel":"...","topics":[{"title":"...","description":"...","keyConcepts":["..."]}]}',
      `Darslar soni: ${dto.lessonCount}.`,
      providedTopics.length
        ? 'O‘qituvchi bergan mavzularga tayangan holda ro‘yxatni so‘ralgan darslar soniga moslang.'
        : `O'qituvchi mavzu bermadi. ${dto.lessonCount} ta mantiqiy mavzu taklif qiling.`,
      'Har mavzu uchun qisqa tavsif va 3-6 ta asosiy tushuncha bering.',
      'Kurs darajasiga mos, amaliy va darsda darhol ishlatiladigan struktura yarating.',
    ]
      .filter(Boolean)
      .join(' ');
  }

  buildTeacherCourseTopicContentPrompt(dto: GenerateCourseTopicContentDto): string {
    return [
      'Siz InkluSteam.uz uchun bitta mavzu bo‘yicha real dars mazmuni yaratadigan AI yordamchisiz.',
      'Javobni o‘zbek lotin yozuvida yozing.',
      physicsGuidance,
      'Natijani faqat JSON formatida qaytaring. Markdown, kod bloklari yoki izoh yozmang.',
      'JSON shakli: {"topic":{"title":"...","description":"...","keyConcepts":["..."],"content":"...","homework":"...","test":{"title":"...","description":"...","questions":[{"prompt":"...","options":[{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],"correctOption":"A","explanation":"..."}]}}}',
      'Berilgan mavzu sarlavhasini saqlang va dars mazmunini kurs darajasiga moslang.',
      "Faqat shu bitta mavzu uchun dars kontenti 4-6 ixcham paragrafdan iborat bo'lsin: kirish, asosiy tushunchalar, amaliy misol, yakuniy xulosa.",
      "Uyga vazifa aniq, tekshiriladigan va shu mavzu bilan bevosita bog'liq bo'lsin.",
      dto.includeTest
        ? `Shu mavzu uchun ${dto.questionCount ?? 5} ta A/B/C/D test savoli yarating.`
        : 'Test kiritmang va "test" qiymatini null qiling.',
      "Kontent o'qituvchi keyinroq tahrirlashi uchun aniq, ixcham va strukturali bo'lsin.",
    ]
      .filter(Boolean)
      .join(' ');
  }

  buildTeacherTestPrompt(dto: GenerateAiTestDto): string {
    return [
      'Siz InkluSteam.uz uchun test drafti tayyorlaydigan AI yordamchisiz.',
      'Javobni o‘zbek lotin yozuvida yozing.',
      physicsGuidance,
      'Natijani faqat JSON formatida qaytaring. Markdown yoki qo‘shimcha izoh yozmang.',
      'JSON shakli: {"test":{"title":"...","description":"...","questions":[{"prompt":"...","options":[{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],"correctOption":"A","explanation":"..."}]}}',
      `Savollar soni: ${dto.questionCount}.`,
      'Har savolda aynan A/B/C/D variantlari bo‘lsin.',
      'Savollar aniq, amaliy va darsda ishlatishga tayyor bo‘lsin.',
      'Izohlar qisqa va foydali bo‘lsin.',
      'Test natijasi yakuniy baho emas; yakuniy qaror o‘qituvchi tasdig‘idan o‘tadi.',
    ]
      .filter(Boolean)
      .join(' ');
  }
}
