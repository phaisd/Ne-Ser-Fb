import type { StudentEvent } from '@/types/event';

export type EventTypeCode =
  | 'MEDITATION'
  | 'CULTURE'
  | 'ACADEMIC_SERVICE'
  | 'FIELD_TRIP'
  | 'ACADEMIC'
  | 'CEREMONY'
  | 'VOLUNTEER'
  | 'SPECIAL';

export interface EventTypeOption {
  code: EventTypeCode;
  emoji: string;
  labelTh: string;
  shortLabelTh: string;
  labelEn: string;
  badgeClass: string;
  isMeditation: boolean;
  certDocCode: string; // e.g. ว.วป, ก.ศว, ก.บว, ก.ทศ
  certTypeCode: string; // stored in certificate_requests.json
  certTitleTh: string;
  certTitleEn: string;
  attendanceBtnLabel: string;
  evalBtnLabel: string;
  memoSubjectPrefix: string;
  memoObjectiveClauseTh: string;
  leftSignerDefaultTitle: string;
  defaultObservationsHeading: string;
  defaultObservationsBody: string;
  defaultSection4Intro: string;
  certActionPhraseTh: string;
  certActionPhraseEn: string;
}

const GENERAL_OBSERVATIONS_BODY =
  `๑. ด้านผลสัมฤทธิ์ตามวัตถุประสงค์: ผู้เข้าร่วมโครงการให้ความสนใจและมีส่วนร่วมในกิจกรรมตามกำหนดการอย่างครบถ้วน สามารถนำองค์ความรู้และประสบการณ์ไปประยุกต์ใช้ได้จริง\n` +
  `๒. ด้านการบริหารจัดการและสถานที่: การดำเนินงานเป็นไปด้วยความเรียบร้อยตามแผนงานและระยะเวลาที่กำหนด\n` +
  `๓. ปัญหา อุปสรรค และข้อเสนอแนะเชิงพัฒนา: ควรต่อยอดการจัดกิจกรรมอย่างต่อเนื่องและเปิดโอกาสให้นิสิตและผู้สนใจมีส่วนร่วมในวงกว้างมากยิ่งขึ้น`;

const GENERAL_SECTION4_INTRO =
  'เพื่อให้การดำเนินงานโครงการและการรับรองผลการเข้าร่วมกิจกรรมของนิสิตเป็นไปด้วยความเรียบร้อย ถูกต้องตามระเบียบของมหาวิทยาลัย คณะทำงานจึงเห็นควรดำเนินการ ดังนี้';

export const EVENT_TYPE_OPTIONS: EventTypeOption[] = [
  {
    code: 'MEDITATION',
    emoji: '🧘',
    labelTh: 'วิปัสสนากัมมัฏฐาน',
    shortLabelTh: 'ปฏิบัติกัมมัฏฐาน',
    labelEn: 'Vipassana Meditation Program',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    isMeditation: true,
    certDocCode: 'ว.วป',
    certTypeCode: 'CERT_VIPASSANA_MEDITATION',
    certTitleTh: 'วุฒิบัตร',
    certTitleEn: 'CERTIFICATE OF COMPLETION',
    attendanceBtnLabel: 'เช็คชื่อ 4 รอบ',
    evalBtnLabel: 'วุฒิบัตร',
    memoSubjectPrefix: 'รายงานสรุปผลการประเมินโครงการปฏิบัติวิปัสสนากัมมัฏฐาน',
    memoObjectiveClauseTh:
      'โดยมีวัตถุประสงค์เพื่อส่งเสริมให้นิสิตได้ฝึกอบรมจิตตภาวนาตามหลักสติปัฏฐาน ๔',
    leftSignerDefaultTitle: 'ประธานคณะทำงานพระวิปัสสนาจารย์',
    defaultObservationsHeading:
      '๓. ปัญหา อุปสรรค และข้อสังเกตจากพระวิปัสสนาจารย์ (Observations & Insights):',
    defaultObservationsBody:
      `๑. ด้านสภาวะธรรมทางกาย (กายานุปัสสนา): นิสิตส่วนใหญ่สามารถกำหนดรู้อิริยาบถหลัก (ยืน เดิน นั่ง นอน) ได้อย่างต่อเนื่อง มีสติระลึกรู้อิริยาบถย่อยดีขึ้นตามลำดับ\n` +
      `๒. ด้านเวทนา (เวทนานุปัสสนา): ในช่วง ๓-๕ วันแรก นิสิตส่วนใหญ่เผชิญกับทุกขเวทนาทางกาย (อาการปวดเมื่อย ชา ตึง) แต่ได้รับการแนะนำให้ใช้ขันติธรรมและการกำหนดรู้ไตรลักษณ์ จนสามารถก้าวข้ามเวทนาได้\n` +
      `๓. ด้านจิตและนิวรณ์ (จิตตานุปัสสนา & ธัมมานุปัสสนา): พบอาการถีนมิทธะ (ความง่วงเหงาหาวนอน) และอุทธัจจะ (ความฟุ้งซ่าน) ในช่วงบ่าย พระวิปัสสนาจารย์ได้แนะนำให้ปรับการเดินจงกรมให้ถี่ขึ้นและกำหนดรู้อาการพอง-ยุบให้ละเอียด\n` +
      `๔. ข้อเสนอแนะเชิงพัฒนา: ควรส่งเสริมการฝึกเจริญสติในชีวิตประจำวันอย่างต่อเนื่องหลังจบโครงการ และสนับสนุนสื่อการสอนปฏิบัติธรรมสองภาษาสำหรับนิสิตนานาชาติ`,
    defaultSection4Intro:
      'เพื่อให้การดำเนินงานด้านกิจการนิสิตและการรับรองมาตรฐานการปฏิบัติวิปัสสนากัมมัฏฐานเป็นไปด้วยความเรียบร้อย ถูกต้องตามระเบียบของมหาวิทยาลัย คณะทำงานจึงเห็นควรดำเนินการ ดังนี้',
    certActionPhraseTh: 'ได้ผ่านการฝึกอบรมและปฏิบัติธรรมตามหลักสูตร',
    certActionPhraseEn: 'has successfully completed the Vipassana Meditation Training Program',
  },
  {
    code: 'CULTURE',
    emoji: '🎭',
    labelTh: 'ส่งเสริมและทำนุบำรุงศิลปวัฒนธรรม',
    shortLabelTh: 'ศิลปวัฒนธรรม',
    labelEn: 'Arts & Cultural Preservation Program',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-200',
    isMeditation: false,
    certDocCode: 'ก.ศว',
    certTypeCode: 'CERT_CULTURE_EVENT',
    certTitleTh: 'เกียรติบัตร',
    certTitleEn: 'CERTIFICATE OF PARTICIPATION',
    attendanceBtnLabel: 'เช็คชื่อ / พิมพ์ A4',
    evalBtnLabel: 'ประมวลผล / เกียรติบัตร',
    memoSubjectPrefix: 'รายงานสรุปผลการดำเนินโครงการส่งเสริมและทำนุบำรุงศิลปวัฒนธรรม',
    memoObjectiveClauseTh:
      'โดยมีวัตถุประสงค์เพื่อส่งเสริม สืบสาน และทำนุบำรุงศิลปวัฒนธรรมและภูมิปัญญาทางพระพุทธศาสนา',
    leftSignerDefaultTitle: 'ประธานคณะทำงานดำเนินโครงการ',
    defaultObservationsHeading: '๓. สรุปผลการดำเนินงาน ปัญหา อุปสรรค และข้อเสนอแนะ:',
    defaultObservationsBody: GENERAL_OBSERVATIONS_BODY,
    defaultSection4Intro: GENERAL_SECTION4_INTRO,
    certActionPhraseTh: 'ได้เข้าร่วมโครงการส่งเสริมและทำนุบำรุงศิลปวัฒนธรรม',
    certActionPhraseEn: 'has participated in the Arts and Cultural Preservation Program',
  },
  {
    code: 'ACADEMIC_SERVICE',
    emoji: '🌐',
    labelTh: 'บริการวิชาการแก่สังคม',
    shortLabelTh: 'บริการวิชาการ',
    labelEn: 'Academic Service Program',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-200',
    isMeditation: false,
    certDocCode: 'ก.บว',
    certTypeCode: 'CERT_ACADEMIC_SERVICE',
    certTitleTh: 'เกียรติบัตร',
    certTitleEn: 'CERTIFICATE OF APPRECIATION',
    attendanceBtnLabel: 'เช็คชื่อ / พิมพ์ A4',
    evalBtnLabel: 'ประมวลผล / เกียรติบัตร',
    memoSubjectPrefix: 'รายงานสรุปผลการดำเนินโครงการบริการวิชาการแก่สังคม',
    memoObjectiveClauseTh:
      'โดยมีวัตถุประสงค์เพื่อเผยแพร่องค์ความรู้และให้บริการวิชาการแก่ชุมชนและสังคมตามพันธกิจของมหาวิทยาลัย',
    leftSignerDefaultTitle: 'ประธานคณะทำงานโครงการบริการวิชาการ',
    defaultObservationsHeading: '๓. สรุปผลการดำเนินงาน ปัญหา อุปสรรค และข้อเสนอแนะ:',
    defaultObservationsBody: GENERAL_OBSERVATIONS_BODY,
    defaultSection4Intro: GENERAL_SECTION4_INTRO,
    certActionPhraseTh: 'ได้เข้าร่วมโครงการบริการวิชาการแก่สังคม',
    certActionPhraseEn: 'has participated in the Academic Service Program',
  },
  {
    code: 'FIELD_TRIP',
    emoji: '🚌',
    labelTh: 'ทัศนศึกษา / ศึกษาดูงาน',
    shortLabelTh: 'ทัศนศึกษา/ดูงาน',
    labelEn: 'Educational Field Trip & Study Visit',
    badgeClass: 'bg-teal-100 text-teal-900 border-teal-200',
    isMeditation: false,
    certDocCode: 'ก.ทศ',
    certTypeCode: 'CERT_FIELD_TRIP',
    certTitleTh: 'เกียรติบัตร',
    certTitleEn: 'CERTIFICATE OF PARTICIPATION',
    attendanceBtnLabel: 'เช็คชื่อ / พิมพ์ A4',
    evalBtnLabel: 'ประมวลผล / เกียรติบัตร',
    memoSubjectPrefix: 'รายงานสรุปผลการดำเนินโครงการทัศนศึกษาและศึกษาดูงาน',
    memoObjectiveClauseTh:
      'โดยมีวัตถุประสงค์เพื่อเปิดโลกทัศน์และเสริมสร้างประสบการณ์การเรียนรู้นอกห้องเรียนแก่นิสิต',
    leftSignerDefaultTitle: 'หัวหน้าคณะ / ผู้ควบคุมการทัศนศึกษา',
    defaultObservationsHeading: '๓. สรุปผลการดำเนินงาน ปัญหา อุปสรรค และข้อเสนอแนะ:',
    defaultObservationsBody: GENERAL_OBSERVATIONS_BODY,
    defaultSection4Intro: GENERAL_SECTION4_INTRO,
    certActionPhraseTh: 'ได้เข้าร่วมโครงการทัศนศึกษาและศึกษาดูงาน',
    certActionPhraseEn: 'has participated in the Educational Field Trip and Study Visit',
  },
  {
    code: 'ACADEMIC',
    emoji: '📚',
    labelTh: 'วิชาการ / อบรม / เสวนา',
    shortLabelTh: 'วิชาการ/เสวนา',
    labelEn: 'Academic Seminar & Training Program',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    isMeditation: false,
    certDocCode: 'ว.วช',
    certTypeCode: 'CERT_ACADEMIC_TRAINING',
    certTitleTh: 'วุฒิบัตร',
    certTitleEn: 'CERTIFICATE OF COMPLETION',
    attendanceBtnLabel: 'เช็คชื่อ / พิมพ์ A4',
    evalBtnLabel: 'ประมวลผล / วุฒิบัตร',
    memoSubjectPrefix: 'รายงานสรุปผลการดำเนินโครงการวิชาการ / อบรมสัมมนา',
    memoObjectiveClauseTh:
      'โดยมีวัตถุประสงค์เพื่อพัฒนาศักยภาพทางวิชาการและเสริมสร้างองค์ความรู้แก่นิสิตและผู้เข้าร่วม',
    leftSignerDefaultTitle: 'ประธานคณะทำงานฝ่ายวิชาการ',
    defaultObservationsHeading: '๓. สรุปผลการดำเนินงาน ปัญหา อุปสรรค และข้อเสนอแนะ:',
    defaultObservationsBody: GENERAL_OBSERVATIONS_BODY,
    defaultSection4Intro: GENERAL_SECTION4_INTRO,
    certActionPhraseTh: 'ได้ผ่านการอบรมและเข้าร่วมโครงการวิชาการ',
    certActionPhraseEn: 'has completed the Academic Training and Seminar Program',
  },
  {
    code: 'CEREMONY',
    emoji: '🏛️',
    labelTh: 'พิธีการ / วันสำคัญทางพระพุทธศาสนา',
    shortLabelTh: 'พิธีการ/วันสำคัญ',
    labelEn: 'Buddhist Ceremony & Special Occasion',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-200',
    isMeditation: false,
    certDocCode: 'ก.พธ',
    certTypeCode: 'CERT_CEREMONY_EVENT',
    certTitleTh: 'เกียรติบัตร',
    certTitleEn: 'CERTIFICATE OF PARTICIPATION',
    attendanceBtnLabel: 'เช็คชื่อ / พิมพ์ A4',
    evalBtnLabel: 'ประมวลผล / เกียรติบัตร',
    memoSubjectPrefix: 'รายงานสรุปผลการดำเนินโครงการพิธีการ / วันสำคัญทางพระพุทธศาสนา',
    memoObjectiveClauseTh:
      'โดยมีวัตถุประสงค์เพื่อส่งเสริมศาสนพิธีและการมีส่วนร่วมในวันสำคัญทางพระพุทธศาสนา',
    leftSignerDefaultTitle: 'ประธานคณะทำงานจัดพิธีการ',
    defaultObservationsHeading: '๓. สรุปผลการดำเนินงาน ปัญหา อุปสรรค และข้อเสนอแนะ:',
    defaultObservationsBody: GENERAL_OBSERVATIONS_BODY,
    defaultSection4Intro: GENERAL_SECTION4_INTRO,
    certActionPhraseTh: 'ได้เข้าร่วมกิจกรรมเนื่องในโอกาส',
    certActionPhraseEn: 'has participated in the Buddhist Ceremony and Special Occasion',
  },
  {
    code: 'VOLUNTEER',
    emoji: '🤝',
    labelTh: 'จิตอาสา / บำเพ็ญสาธารณประโยชน์',
    shortLabelTh: 'จิตอาสา',
    labelEn: 'Volunteer & Community Service Program',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    isMeditation: false,
    certDocCode: 'ก.จอ',
    certTypeCode: 'CERT_VOLUNTEER_EVENT',
    certTitleTh: 'เกียรติบัตร',
    certTitleEn: 'CERTIFICATE OF APPRECIATION',
    attendanceBtnLabel: 'เช็คชื่อ / พิมพ์ A4',
    evalBtnLabel: 'ประมวลผล / เกียรติบัตร',
    memoSubjectPrefix: 'รายงานสรุปผลการดำเนินโครงการจิตอาสาและบำเพ็ญสาธารณประโยชน์',
    memoObjectiveClauseTh:
      'โดยมีวัตถุประสงค์เพื่อปลูกฝังจิตสาธารณะและการบำเพ็ญประโยชน์ต่อสังคมของนิสิต',
    leftSignerDefaultTitle: 'ประธานคณะทำงานโครงการจิตอาสา',
    defaultObservationsHeading: '๓. สรุปผลการดำเนินงาน ปัญหา อุปสรรค และข้อเสนอแนะ:',
    defaultObservationsBody: GENERAL_OBSERVATIONS_BODY,
    defaultSection4Intro: GENERAL_SECTION4_INTRO,
    certActionPhraseTh: 'ได้เข้าร่วมปฏิบัติหน้าที่จิตอาสาในโครงการ',
    certActionPhraseEn: 'has volunteered and contributed to the Community Service Program',
  },
  {
    code: 'SPECIAL',
    emoji: '🌟',
    labelTh: 'กิจกรรมและโครงการทั่วไป',
    shortLabelTh: 'กิจกรรมทั่วไป',
    labelEn: 'General Student Activity & Project',
    badgeClass: 'bg-violet-100 text-violet-900 border-violet-200',
    isMeditation: false,
    certDocCode: 'ก.กจ',
    certTypeCode: 'CERT_GENERAL_PROJECT',
    certTitleTh: 'เกียรติบัตร',
    certTitleEn: 'CERTIFICATE OF PARTICIPATION',
    attendanceBtnLabel: 'เช็คชื่อ / พิมพ์ A4',
    evalBtnLabel: 'ประมวลผล / เกียรติบัตร',
    memoSubjectPrefix: 'รายงานสรุปผลการดำเนินโครงการ',
    memoObjectiveClauseTh:
      'โดยมีวัตถุประสงค์เพื่อส่งเสริมการเรียนรู้และพัฒนาศักยภาพของนิสิตและผู้เข้าร่วมโครงการ',
    leftSignerDefaultTitle: 'ประธานคณะทำงานดำเนินโครงการ',
    defaultObservationsHeading: '๓. สรุปผลการดำเนินงาน ปัญหา อุปสรรค และข้อเสนอแนะ:',
    defaultObservationsBody: GENERAL_OBSERVATIONS_BODY,
    defaultSection4Intro: GENERAL_SECTION4_INTRO,
    certActionPhraseTh: 'ได้เข้าร่วมโครงการ',
    certActionPhraseEn: 'has successfully participated in the program',
  },
];

const EVENT_TYPE_MAP = new Map<string, EventTypeOption>(
  EVENT_TYPE_OPTIONS.map((opt) => [opt.code, opt])
);

const EXPLICIT_NON_MEDITATION_TYPES = new Set<string>([
  'CULTURE',
  'ACADEMIC_SERVICE',
  'FIELD_TRIP',
  'ACADEMIC',
  'CEREMONY',
  'VOLUNTEER',
]);

/**
 * Determine whether an event is a Vipassana Meditation project (2-dimension evaluation + interview).
 */
export function isMeditationEvent(
  event?: Pick<StudentEvent, 'eventType' | 'durationFormat' | 'meditationConfig' | 'title'> | null
): boolean {
  if (!event) return false;
  const code = String(event.eventType || '').toUpperCase();
  if (code === 'MEDITATION') return true;
  if (event.durationFormat === 'LONG_TERM_MEDITATION') return true;
  if (event.meditationConfig?.isMeditationEvent === true) return true;
  if (EXPLICIT_NON_MEDITATION_TYPES.has(code)) return false;

  const title = String(event.title || '');
  return (
    title.includes('วิปัสสนา') ||
    title.includes('กัมมัฏฐาน') ||
    title.toLowerCase().includes('meditation')
  );
}

/**
 * Resolve the full EventTypeOption profile for any StudentEvent.
 */
export function getEventTypeProfile(
  event?: Pick<StudentEvent, 'eventType' | 'durationFormat' | 'meditationConfig' | 'title'> | null
): EventTypeOption {
  if (isMeditationEvent(event)) {
    return EVENT_TYPE_MAP.get('MEDITATION')!;
  }
  const code = String(event?.eventType || '').toUpperCase();
  return EVENT_TYPE_MAP.get(code) || EVENT_TYPE_MAP.get('SPECIAL')!;
}
