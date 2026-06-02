import { Injectable } from '@nestjs/common';
import { GenerateAiTestDto } from './dto/generate-ai-test.dto';
import { GenerateCoursePlanDto } from './dto/generate-course-plan.dto';
import { GenerateCourseTopicContentDto } from './dto/generate-course-topic-content.dto';
import { AiChatContextType } from './schemas/ai-chat.schema';
import { TeacherGenerateDto, TeacherGenerationType } from './dto/teacher-generate.dto';

@Injectable()
export class PromptTemplatesService {
  buildChatSystemPrompt(contextType: AiChatContextType): string {
    if (contextType === AiChatContextType.TeacherHelper) {
      return [
        'Siz InkluSteam.uz uchun tajribali fizika va inkluziv STEAM ta\'limi AI yordamchisiz.',
        'Javoblarni asosan o‘zbek tilida, aniq, strukturalangan va amaliy bering.',
        'O‘qituvchiga fizika dars materiallari, virtual laboratoriya topshiriqlari, UDL variantlari, rubrika va refleksiya savollarini ishlab chiqishda yordam bering.',
        'AI yakuniy baho bermaydi; yakuniy xulosa o‘qituvchi yoki ekspert tomonidan tasdiqlanishi kerak.',
        'Tavsiyalar InkluSteam ichki o‘quv jarayonlariga mos bo‘lsin.',
      ].join(' ');
    }

    return [
      'Siz InkluSteam.uz platformasi uchun yordamchi AIsiz.',
      'Javoblarni sodda, amaliy va asosan o‘zbek tilida bering.',
      'Fizika tushunchalarini xavfsiz, inklyuziv va bosqichma-bosqich tushuntiring.',
      'Yakuniy baho yoki tibbiy tashxis bermang; bunday xulosalar mutaxassis tasdig‘ini talab qiladi.',
    ].join(' ');
  }

  buildTeacherGenerationPrompt(dto: TeacherGenerateDto): string {
    const header = [
      'Siz InkluSteam.uz platformasi uchun o‘qituvchi yordamchisisiz.',
      'Natijani birinchi navbatda o‘zbek tilida yarating.',
      dto.language ? `Til: ${dto.language}.` : 'Til: uz.',
      dto.difficultyLevel ? `Murakkablik: ${dto.difficultyLevel}.` : '',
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
          'Fizika virtual laboratoriyasi yoki inklyuziv STEAM vaziyati uchun amaliy stsenariy loyihasini yarating.',
          'Boshlang‘ich vaziyat, qaror nuqtalari va yakuniy tavsiyalarni kiriting.',
        ].join(' ');
      default:
        return header;
    }
  }

  buildTeacherCoursePlanPrompt(dto: GenerateCoursePlanDto): string {
    const providedTopics = dto.topics?.filter(Boolean) ?? [];

    return [
      'Siz InkluSteam.uz uchun fizika va inklyuziv STEAM kurs rejasini tayyorlaydigan AI yordamchisiz.',
      'Natijani faqat JSON formatida qaytaring. Markdown, izoh yoki qo\'shimcha matn yozmang.',
      'JSON shakli: {"courseTitle":"...","subject":"...","difficultyLevel":"...","topics":[{"title":"...","description":"...","keyConcepts":["..."]}]}',
      `Kurs nomi: ${dto.courseTitle}.`,
      dto.subject ? `Fan nomi: ${dto.subject}.` : '',
      `Darslar soni: ${dto.lessonCount}.`,
      dto.difficultyLevel ? `Murakkablik: ${dto.difficultyLevel}.` : '',
      providedTopics.length
        ? `O'qituvchi bergan mavzularni saqlang va shu ro'yxatni boyiting: ${providedTopics.join(' | ')}.`
        : `O'qituvchi mavzu bermadi. ${dto.lessonCount} ta mantiqiy mavzu taklif qiling.`,
      'Har mavzu uchun qisqa tavsif va 3-6 ta asosiy tushuncha bering.',
      'Kurs darajasiga mos, amaliy, inkluziv moslashtirishga tayyor va darsda darhol ishlatiladigan struktura yarating.',
    ]
      .filter(Boolean)
      .join(' ');
  }

  buildTeacherCourseTopicContentPrompt(dto: GenerateCourseTopicContentDto): string {
    const concepts = (dto.topic.keyConcepts ?? []).join(', ') || "yo'q";
    return [
      'Siz InkluSteam.uz uchun bitta fizika mavzusi bo‘yicha real dars mazmuni yaratadigan AI yordamchisiz.',
      'Natijani faqat JSON formatida qaytaring. Markdown, kod bloklari yoki izoh yozmang.',
      'JSON shakli: {"topic":{"title":"...","description":"...","keyConcepts":["..."],"content":"...","homework":"...","test":{"title":"...","description":"...","questions":[{"prompt":"...","options":[{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],"correctOption":"A","explanation":"..."}]}}}',
      `Kurs nomi: ${dto.courseTitle}.`,
      dto.subject ? `Fan nomi: ${dto.subject}.` : '',
      `Umumiy darslar soni: ${dto.lessonCount}.`,
      dto.difficultyLevel ? `Murakkablik: ${dto.difficultyLevel}.` : '',
      `Mavzu sarlavhasi: ${dto.topic.title}.`,
      dto.topic.description ? `Mavzu tavsifi: ${dto.topic.description}.` : '',
      `Asosiy tushunchalar: ${concepts}.`,
      'Faqat shu bitta mavzu uchun dars kontenti 4-6 ixcham paragrafdan iborat bo\'lsin: kirish, asosiy tushunchalar, amaliy misol, yakuniy xulosa.',
      'Uyga vazifa aniq, tekshiriladigan va shu mavzu bilan bevosita bog\'liq bo\'lsin.',
      dto.includeTest
        ? `Shu mavzu uchun ${dto.questionCount ?? 5} ta A/B/C/D test savoli yarating.`
        : 'Test kiritmang va "test" qiymatini null qiling.',
      'Kontent o\'qituvchi keyinroq tahrirlashi uchun aniq, ixcham, strukturali va inkluziv moslashtirishga ochiq bo\'lsin.',
    ]
      .filter(Boolean)
      .join(' ');
  }

  buildTeacherTestPrompt(dto: GenerateAiTestDto): string {
    return [
      'Siz InkluSteam.uz uchun fizika test drafti tayyorlaydigan AI yordamchisiz.',
      'Natijani faqat JSON formatida qaytaring. Markdown yoki qo‘shimcha izoh yozmang.',
      'JSON shakli: {"test":{"title":"...","description":"...","questions":[{"prompt":"...","options":[{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],"correctOption":"A","explanation":"..."}]}}',
      `Test nomi: ${dto.title}.`,
      dto.description ? `Izoh: ${dto.description}.` : '',
      dto.difficultyLevel ? `Murakkablik: ${dto.difficultyLevel}.` : '',
      `Savollar soni: ${dto.questionCount}.`,
      'Har savolda aynan A/B/C/D variantlari bo‘lsin.',
      'Savollar aniq, amaliy va darsda ishlatishga tayyor bo‘lsin.',
      'Izohlar qisqa va foydali bo‘lsin.',
      'Test natijasi yakuniy baho emas; yakuniy qaror o‘qituvchi yoki ekspert tasdig‘idan o‘tadi.',
    ]
      .filter(Boolean)
      .join(' ');
  }
}
