export type Lang = "en" | "fr" | "ar";
export const LANGS: { code: Lang; label: string; dir: "ltr" | "rtl" }[] = [
  { code: "en", label: "EN", dir: "ltr" },
  { code: "fr", label: "FR", dir: "ltr" },
  { code: "ar", label: "عربي", dir: "rtl" },
];

const en = {
  dashboard: "Dashboard", map: "GIS Map", farms: "Farm Registry", survey: "Field Survey",
  verification: "Verification", literature: "Literature Evidence", risk: "Risk & Spatial Analysis",
  recommendations: "Recommendations", reports: "Reports & Export", team: "Team & Roles",
  subtitle: "Oryctes agamemnon · Oued Souf surveillance",
  farmsRegistered: "Farms registered", farmsSurveyed: "Farms surveyed", fieldVisits: "Field visits",
  palmsInspected: "Palms inspected", confirmedFarms: "Confirmed positive farms",
  suspected: "Suspected cases", notDetected: "Not detected during visit", uncertain: "Uncertain / not assessed",
  confirmed: "Confirmed",
  noRecords: "No field records yet. Every statistic is calculated from records you enter — nothing is fabricated.",
  literatureBaseline: "Literature baseline (published records, separate from field data)",
  workingRole: "Working role (scaffold preview — not real authentication)",
  publicAggregates: "Public view: aggregated statistics and literature summaries only. Farm-level records are withheld.",
  insufficientRisk: "Insufficient verified data for a reliable risk prediction.",
  save: "Save", search: "Search", archive: "Archive", archived: "Archived",
};
export type Dict = typeof en;
const fr: Dict = {
  dashboard: "Tableau de bord", map: "Carte SIG", farms: "Registre des exploitations", survey: "Enquête de terrain",
  verification: "Vérification", literature: "Données bibliographiques", risk: "Risque et analyse spatiale",
  recommendations: "Recommandations", reports: "Rapports et export", team: "Équipe et rôles",
  subtitle: "Oryctes agamemnon · surveillance de l'Oued Souf",
  farmsRegistered: "Exploitations enregistrées", farmsSurveyed: "Exploitations prospectées", fieldVisits: "Visites de terrain",
  palmsInspected: "Palmiers inspectés", confirmedFarms: "Exploitations positives confirmées",
  suspected: "Cas suspects", notDetected: "Non détecté lors de la visite", uncertain: "Incertain / non évalué",
  confirmed: "Confirmé",
  noRecords: "Aucun enregistrement de terrain. Chaque statistique est calculée à partir de vos données — rien n'est inventé.",
  literatureBaseline: "Base bibliographique (données publiées, distinctes du terrain)",
  workingRole: "Rôle de travail (aperçu — pas une authentification réelle)",
  publicAggregates: "Vue publique : statistiques agrégées et synthèses bibliographiques uniquement.",
  insufficientRisk: "Données vérifiées insuffisantes pour une prédiction de risque fiable.",
  save: "Enregistrer", search: "Rechercher", archive: "Archiver", archived: "Archivé",
};
const ar: Dict = {
  dashboard: "لوحة القيادة", map: "خريطة نظم المعلومات الجغرافية", farms: "سجل المزارع", survey: "المسح الميداني",
  verification: "التحقق", literature: "الأدلة المنشورة", risk: "المخاطر والتحليل المكاني",
  recommendations: "التوصيات", reports: "التقارير والتصدير", team: "الفريق والأدوار",
  subtitle: "Oryctes agamemnon · مراقبة وادي سوف",
  farmsRegistered: "المزارع المسجلة", farmsSurveyed: "المزارع الممسوحة", fieldVisits: "الزيارات الميدانية",
  palmsInspected: "النخيل المفحوص", confirmedFarms: "المزارع المؤكدة الإصابة",
  suspected: "الحالات المشتبهة", notDetected: "لم يُرصد أثناء الزيارة", uncertain: "غير مؤكد / لم يُقيَّم",
  confirmed: "مؤكد",
  noRecords: "لا توجد سجلات ميدانية بعد. كل إحصائية محسوبة من السجلات المدخلة — لا شيء مختلق.",
  literatureBaseline: "الأساس المنشور (بيانات منشورة، منفصلة عن بيانات الميدان)",
  workingRole: "دور العمل (معاينة — ليس مصادقة حقيقية)",
  publicAggregates: "العرض العام: إحصائيات مجمعة وملخصات منشورة فقط.",
  insufficientRisk: "بيانات موثقة غير كافية للتنبؤ الموثوق بالمخاطر.",
  save: "حفظ", search: "بحث", archive: "أرشفة", archived: "مؤرشف",
};
export const DICT: Record<Lang, Dict> = { en, fr, ar };
