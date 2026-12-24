// Human labels for dataset slugs. No raw slug (underscores, dots) may ever reach the screen.
const EQUIP: Record<string, [string, string]> = {
  dumbbell: ['دمبل', 'Dumbbell'],
  barbell: ['بار', 'Barbell'],
  kettlebell: ['كيتل بيل', 'Kettlebell'],
  cable: ['كابل', 'Cable'],
  pull_up_bar: ['بار عقلة', 'Pull-up bar'],
  ez_bar: ['بار EZ', 'EZ bar'],
  resistance_band: ['باند مقاومة', 'Resistance band'],
  smith_machine: ['جهاز سميث', 'Smith machine'],
  flat_bench: ['مقعد مستوٍ', 'Flat bench'],
  loop_band: ['باند حلقي', 'Loop band'],
  suspension_trainer: ['جهاز تعليق', 'Suspension trainer'],
  rings: ['حلقات', 'Rings'],
  bosu_ball: ['كرة توازن نصفية', 'BOSU ball'],
  stability_ball: ['كرة ثبات', 'Stability ball'],
  leg_press: ['جهاز ضغط الأرجل', 'Leg press'],
  dip_station: ['جهاز غطس', 'Dip station'],
  plates: ['أقراص وزن', 'Weight plates'],
  leg_curl: ['جهاز ثني الأرجل', 'Leg curl'],
  dip_machine: ['جهاز غطس', 'Dip machine'],
  plyo_box: ['صندوق قفز', 'Plyo box'],
  standing_calf_raise_machine: ['جهاز رفع السمانة واقفًا', 'Standing calf raise machine'],
  leg_extension: ['جهاز مد الأرجل', 'Leg extension'],
  battle_rope: ['حبال المعركة', 'Battle rope'],
  sled: ['مزلجة', 'Sled'],
  lat_pulldown_machine: ['جهاز سحب أمامي', 'Lat pulldown machine'],
  hack_squat: ['جهاز هاك سكوات', 'Hack squat'],
  treadmill: ['سير كهربائي', 'Treadmill'],
  plate_loaded_lateral_raise_machine: ['جهاز رفع جانبي بأقراص', 'Plate-loaded lateral raise'],
  shoulder_press_machine: ['جهاز ضغط الكتف', 'Shoulder press machine'],
  air_bike: ['دراجة هوائية', 'Air bike'],
  trap_bar: ['بار سداسي', 'Trap bar'],
  hip_thrust_machine: ['جهاز دفع الحوض', 'Hip thrust machine'],
  elliptical: ['جهاز إليبتكال', 'Elliptical'],
  assisted_pullup_machine: ['جهاز مساعدة العقلة', 'Assisted pull-up machine'],
  hip_abduction_machine: ['جهاز فتح الحوض', 'Hip abduction machine'],
  slam_ball: ['كرة طبية للضرب', 'Slam ball'],
  rower: ['جهاز تجديف', 'Rower'],
  plate_loaded_dip_machine: ['جهاز غطس بأقراص', 'Plate-loaded dip machine'],
  climbing_rope: ['حبل تسلق', 'Climbing rope'],
  sandbag: ['كيس رمل', 'Sandbag'],
  glute_ham_developer: ['جهاز مؤخرة وخلفية', 'Glute-ham developer'],
  shrug_machine: ['جهاز شراغة', 'Shrug machine'],
  preacher_curl_machine: ['جهاز ثني الملقّن', 'Preacher curl machine'],
  stair_climber: ['جهاز صعود الدرج', 'Stair climber'],
  tricep_extension_machine: ['جهاز مد الترايسبس', 'Tricep extension machine'],
  donkey_calf_raise_machine: ['جهاز رفع سمانة الحمار', 'Donkey calf raise machine'],
  medicine_ball: ['كرة طبية', 'Medicine ball'],
  ab_crunch_machine: ['جهاز كرنش', 'Ab crunch machine'],
  jump_rope: ['حبل قفز', 'Jump rope'],
  ab_wheel: ['عجلة البطن', 'Ab wheel'],
  seated_row_machine: ['جهاز سحب جالسًا', 'Seated row machine'],
  back_extension_machine: ['جهاز تمديد الظهر', 'Back extension machine'],
  chest_press_machine: ['جهاز ضغط الصدر', 'Chest press machine'],
  chest_fly_machine: ['جهاز تفتيح الصدر', 'Chest fly machine'],
  wrist_roller: ['بكرة الرسغ', 'Wrist roller'],
  hip_adduction_machine: ['جهاز ضم الحوض', 'Hip adduction machine'],
  ski_erg: ['جهاز تزلج', 'Ski erg'],
  pec_deck: ['جهاز بيك ديك', 'Pec deck'],
  wall_ball: ['كرة الحائط', 'Wall ball'],
  reverse_fly_machine: ['جهاز تفتيح عكسي', 'Reverse fly machine'],
  stationary_bike: ['دراجة ثابتة', 'Stationary bike'],
  seated_calf_raise_machine: ['جهاز رفع السمانة جالسًا', 'Seated calf raise machine'],
  bicep_curl_machine: ['جهاز ثني البايسبس', 'Bicep curl machine'],
}

const MUSCLE: Record<string, [string, string]> = {
  abductors: ['مفتحات الحوض', 'Abductors'],
  adductors: ['مقربات الفخذ', 'Adductors'],
  anterior_deltoid: ['الكتف الأمامي', 'Anterior deltoid'],
  biceps_brachii: ['البايسبس', 'Biceps brachii'],
  brachialis: ['العضلة العضدية', 'Brachialis'],
  brachioradialis: ['العضلة الكعبرية', 'Brachioradialis'],
  erector_spinae: ['الناصبة للعمود الفقري', 'Erector spinae'],
  forearm_extensors: ['باسطات الساعد', 'Forearm extensors'],
  forearm_flexors: ['مثنيات الساعد', 'Forearm flexors'],
  forearms: ['الساعد', 'Forearms'],
  gastrocnemius: ['السمانة', 'Gastrocnemius'],
  gluteus_maximus: ['المؤخرة الكبيرة', 'Gluteus maximus'],
  gluteus_medius: ['المؤخرة الوسطى', 'Gluteus medius'],
  hamstrings: ['الخلفية', 'Hamstrings'],
  hip_flexors: ['مثنيات الحوض', 'Hip flexors'],
  infraspinatus_teres_minor: ['تحت الشوكة والمدورة الصغرى', 'Infraspinatus / teres minor'],
  lateral_deltoid: ['الكتف الجانبي', 'Lateral deltoid'],
  latissimus_dorsi: ['الظهر العريض', 'Latissimus dorsi'],
  obliques: ['الجوانب', 'Obliques'],
  pectoralis_major: ['الصدر الكبيرة', 'Pectoralis major'],
  posterior_deltoid: ['الكتف الخلفي', 'Posterior deltoid'],
  quadratus_lumborum: ['المربعة القطنية', 'Quadratus lumborum'],
  quadriceps: ['الفخذية الأمامية', 'Quadriceps'],
  rectus_abdominis: ['البطن المستقيمة', 'Rectus abdominis'],
  rhomboids: ['المعينية', 'Rhomboids'],
  serratus_anterior: ['المنشارية الأمامية', 'Serratus anterior'],
  soleus: ['التوين', 'Soleus'],
  supraspinatus: ['فوق الشوكة', 'Supraspinatus'],
  tibialis_anterior: ['القصبية الأمامية', 'Tibialis anterior'],
  transverse_abdominis: ['البطن المستعرضة', 'Transverse abdominis'],
  trapezius: ['شبه المنحرفة', 'Trapezius'],
  triceps_brachii: ['الترايسبس', 'Triceps brachii'],
}


const tc = (v: string) => v
  .split(' ')
  .map((w) => w.split('/').map((p2) => p2.split('-').map((p3) => {
    const lower = p3.toLowerCase()
    if (lower === 'ez') return 'EZ'
    if (lower === 'bosu') return 'Bosu'
    return p3.charAt(0).toUpperCase() + p3.slice(1)
  }).join('-')).join('/'))
  .join(' ')

const clean = (slug: string) => slug.trim().toLowerCase().replace(/^muscle\./, '').replace(/^equipment\./, '')

const fallback = (slug: string) => slug.replace(/^[a-z]+\./, '').replace(/[_.]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export function equipmentLabel(slug: string | null | undefined, lang: string): string {
  if (!slug) return ''
  const hit = EQUIP[clean(slug)]
  if (!hit) return fallback(slug)
  return tc(hit[1])
}

export function muscleLabel(slug: string | null | undefined, lang: string): string {
  if (!slug) return ''
  const hit = MUSCLE[clean(slug)]
  if (!hit) return fallback(slug)
  return tc(hit[1])
}

/** Arabic label, with the English name alongside when asked for. */
// Display labels are English everywhere (his instruction): clean words, never a slug.
export function equipmentText(slug: string | null | undefined, _lang = 'ar', _withEnglish = false): string {
  return equipmentLabel(slug, 'en')
}

export function muscleText(slug: string | null | undefined, _lang = 'ar', _withEnglish = false): string {
  return muscleLabel(slug, 'en')
}
