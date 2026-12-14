/**
 * Suggests one of the app's categories for an imported payment.
 * Alipay already labels each payment (交易分类), so we map those labels.
 * WeChat doesn't, so we look for common merchant and product keywords.
 * The person can change any suggestion before importing.
 */

const ALIPAY_CATEGORIES: Record<string, string> = {
  餐饮美食: "food",
  交通出行: "transport",
  爱车养车: "transport",
  酒店旅游: "travel",
  住房物业: "housing",
  生活服务: "housing",
  充值缴费: "housing",
  医疗健康: "health",
  美容美发: "health",
  运动户外: "leisure",
  文化休闲: "leisure",
  休闲娱乐: "leisure",
  教育培训: "education",
  日用百货: "shopping",
  服饰装扮: "shopping",
  数码电器: "shopping",
  家居家装: "shopping",
  母婴亲子: "shopping",
  宠物: "shopping",
  商业服务: "other",
  转账红包: "other",
  亲友代付: "other",
  其他: "other",
};

/** Keyword → category, checked in order. Chinese merchant names first, then common Latin-script ones. */
const KEYWORDS: [RegExp, string][] = [
  [/滴滴|地铁|公交|出行|高铁|铁路|12306|打车|单车|骑行|加油|停车|曹操|高德|哈啰|美团打车|航空|机票|\b(uber|cabify|bolt|taxi|metro|renfe|alsa|bus|grab|lyft|repsol|cepsa|shell|bp|parking|parking)\b|gasolin/i, "transport"],
  [/酒店|宾馆|民宿|携程|飞猪|去哪儿|同程|景区|门票|旅游|寺|庙|博物馆|祈愿|\b(hotel|hostel|airbnb|booking|ryanair|iberia|vueling|easyjet|airlines?|agoda|trip\.com)\b/i, "travel"],
  [/餐|饭|面|粉|火锅|烧烤|串|奶茶|咖啡|瑞幸|星巴克|喜茶|蜜雪|麦当劳|肯德基|汉堡|饺子|包子|外卖|饿了么|美团外卖|食|小吃|甜品|面包|烘焙|茶饮|便利店|全家|罗森|7-?11|7-?eleven|生煎|水果|果切|鸡蛋仔|糕|饼|粥|甜|\b(restaurante?|caf[eé]|coffee|starbucks|mcdonald'?s|burger|pizza|kfc|sushi|bakery|panader[ií]a|mercadona|carrefour|lidl|aldi|eroski|supermercado|glovo|just eat|deliveroo|uber eats)\b/i, "food"],
  [/医院|药|诊所|医疗|体检|牙|\b(farmacia|pharmacy|cl[ií]nica|hospital|dentist|dental)\b/i, "health"],
  [/学校|课程|培训|书店|教材|考试|学费|打印|复印|HSK|\b(universidad|university|course|udemy|coursera|librer[ií]a)\b/i, "education"],
  [/电影|影城|KTV|游戏|健身|音乐|演出|网吧|会员|视频|卡丁车|体育|唱游|游乐|乐园|密室|剧本杀|桌游|爱奇艺|腾讯视频|优酷|B站|哔哩|\b(cine|cinema|netflix|spotify|steam|playstation|gym|gimnasio|disney|hbo|concierto|ticketmaster)\b/i, "leisure"],
  [/房租|租金|物业|水费|电费|燃气|话费|宽带|充值|\b(iberdrola|endesa|naturgy|movistar|vodafone|orange|alquiler|rent)\b/i, "housing"],
  [/淘宝|天猫|京东|拼多多|超市|商场|百货|服饰|服装|鞋|数码|小米|苹果|优衣库|名创|屈臣氏|盒马|永辉|沃尔玛|家乐福|\b(amazon|zara|primark|ikea|h&m|decathlon|apple store|el corte ingl[eé]s|mediamarkt|uniqlo|shein|aliexpress)\b/i, "shopping"],
];

export function categorize(input: { appCategory?: string; counterparty?: string; item?: string; type?: string }): string {
  const mapped = input.appCategory ? ALIPAY_CATEGORIES[input.appCategory] : undefined;
  if (mapped && mapped !== "other") return mapped;

  const haystack = `${input.counterparty ?? ""} ${input.item ?? ""} ${input.type ?? ""}`;
  for (const [pattern, category] of KEYWORDS) {
    if (pattern.test(haystack)) return category;
  }
  return mapped ?? "other";
}
