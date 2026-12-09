const prompts={
  chart:'در یک چارت سازمانی تفاوت نمای چیدمان سمت‌ها و نمای دپارتمان‌ها را توضیح بده.',
  kpi:'شاخص کلیدی عملکرد چیست و چرا باید تعریف، هدف و بازه اندازه‌گیری مشخص داشته باشد؟',
  okr:'تفاوت هدف و نتیجه کلیدی در OKR چیست؟',
  governance:'تفاوت ماتریس RACI و تفویض اختیار چیست؟',
};

export type PublicTopic=keyof typeof prompts;

export function publicTopicPrompt(topic:unknown):string|null {
  return typeof topic==='string'&&Object.hasOwn(prompts,topic)?prompts[topic as PublicTopic]:null;
}

const topicQuestions:Record<PublicTopic,RegExp>={
  chart:/^(?:رنگ بندی چارت چیه|تفاوت نمای سمت ها و دپارتمان ها چیست)$/,
  kpi:/^(?:kpi|شاخص کلیدی عملکرد)(?: چیه| چیست)$/,
  okr:/^(?:okr چیه|okr چیست|تفاوت هدف و نتیجه کلیدی چیست)$/,
  governance:/^(?:raci و doa چه فرقی دارند|تفاوت raci و doa چیست)$/,
};

export function publicTopicForQuestion(question:string):PublicTopic|null{
  const normalized=question.normalize('NFKC').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک')
    .replace(/[\u200c?؟]/g,' ').replace(/\s+/g,' ').trim();
  const match=(Object.entries(topicQuestions) as [PublicTopic,RegExp][]).find(([,pattern])=>pattern.test(normalized));
  return match?.[0]??null;
}
