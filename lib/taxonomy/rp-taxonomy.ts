export type TaxonomyPositioning = Record<string, string>;

export const RP_POSITIONING: TaxonomyPositioning = {
  fr: "Cadres supérieurs & profils rares",
  en: "Senior leaders & rare profiles",
  es: "Altos perfiles directivos y perfiles raros",
  de: "Führungskräfte & seltene Spezialisten",
  it: "Quadri e profili rari",
  ar: "الكفاءات القيادية والتنفيذية والمتخصصون ذوو الندرة",
  nl: "Senior executives & zeldzame profielen",
};

export type TaxonomyNode = {
  code: string;
  name: Record<string, string>;
  positioning: TaxonomyPositioning;
  subcategories: Array<{ code: string; name: Record<string, string>; positioning: TaxonomyPositioning }>;
};

export const RP_TAXONOMY: TaxonomyNode[] = [
  { code: "INDUSTRIE", name: { fr: "Industrie", en: "Industry", es: "Industria", de: "Industrie", it: "Industria", nl: "Industrie", ar: "الصناعة" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "PRODUCTION", name: { fr: "Production", en: "Production", es: "Producción", de: "Produktion", it: "Produzione", nl: "Productie", ar: "الإنتاج" },
      positioning: RP_POSITIONING },
    { code: "MAINTENANCE", name: { fr: "Maintenance", en: "Maintenance", es: "Mantenimiento", de: "Instandhaltung", it: "Manutenzione", nl: "Onderhoud", ar: "الصيانة" },
      positioning: RP_POSITIONING },
    { code: "QUALITE", name: { fr: "Qualité / QHSE", en: "Quality / HSE", es: "Calidad / HSE", de: "Qualität / HSE", it: "Qualità / HSE", nl: "Kwaliteit / HSE", ar: "الجودة / السلامة" },
      positioning: RP_POSITIONING },
    { code: "METHODES_INDUSTRIELLES", name: { fr: "Méthodes / Industrialisation", en: "Industrial Engineering", es: "Métodos / Industrialización", de: "Industrial Engineering", it: "Metodi / Industrializzazione", nl: "Methoden / Industrialisatie", ar: "الهندسة الصناعية" },
      positioning: RP_POSITIONING },
    { code: "SUPPLY_INDUSTRIELLE", name: { fr: "Supply chain industrielle", en: "Industrial Supply Chain", es: "Cadena de suministro industrial", de: "Industrielle Lieferkette", it: "Supply chain industriale", nl: "Industriële Supply Chain", ar: "سلسلة التوريد الصناعية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "LOGISTIQUE", name: { fr: "Logistique & Supply Chain", en: "Logistics & Supply Chain", es: "Logística y Supply Chain", de: "Logistik & Supply Chain", it: "Logistica e Supply Chain", nl: "Logistiek & Supply Chain", ar: "اللوجستيات وسلسلة الإمداد" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "LOGISTIQUE_TRANSPORT", name: { fr: "Logistique / Transport", en: "Logistics / Transport", es: "Logística / Transporte", de: "Logistik / Transport", it: "Logistica / Trasporti", nl: "Logistiek / Transport", ar: "اللوجستيات / النقل" },
      positioning: RP_POSITIONING },
    { code: "CONDUCTEUR_TRAIN", name: { fr: "Conducteur de train", en: "Train Driver", es: "Maquinista de tren", de: "Triebfahrzeugführer", it: "Macchinista ferroviario", nl: "Treinmachinist", ar: "سائق قطار" },
      positioning: RP_POSITIONING },
    { code: "ACHATS", name: { fr: "Achats", en: "Procurement", es: "Compras", de: "Einkauf", it: "Acquisti", nl: "Inkoop", ar: "المشتريات" },
      positioning: RP_POSITIONING },
    { code: "SUPPLY_CHAIN", name: { fr: "Supply Chain", en: "Supply Chain", es: "Supply Chain", de: "Supply Chain", it: "Supply Chain", nl: "Supply Chain", ar: "سلسلة الإمداد" },
      positioning: RP_POSITIONING },
    { code: "PLANIFICATION", name: { fr: "Planification / Ordonnancement", en: "Planning / Scheduling", es: "Planificación / Programación", de: "Planung / Disposition", it: "Pianificazione", nl: "Planning / Werkvoorbereiding", ar: "التخطيط والجدولة" },
      positioning: RP_POSITIONING },
    { code: "WAREHOUSING", name: { fr: "Entrepôt / Warehouse", en: "Warehousing", es: "Almacén", de: "Lager", it: "Magazzino", nl: "Magazijn / Warehousing", ar: "المستودعات" },
      positioning: RP_POSITIONING },
  ]},
  { code: "COMMERCE", name: { fr: "Commerce & Business", en: "Sales & Business", es: "Comercio y Negocio", de: "Vertrieb & Business", it: "Vendite e Business", nl: "Verkoop & Business", ar: "التجارة والأعمال" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "VENTE_B2B", name: { fr: "Vente B2B", en: "B2B Sales", es: "Ventas B2B", de: "B2B-Vertrieb", it: "Vendite B2B", nl: "B2B-verkoop", ar: "مبيعات B2B" },
      positioning: RP_POSITIONING },
    { code: "GRANDS_COMPTES", name: { fr: "Grands comptes / Key Account", en: "Key Account Management", es: "Grandes cuentas", de: "Key Account Management", it: "Key Account", nl: "Key Account Management", ar: "إدارة الحسابات الرئيسية" },
      positioning: RP_POSITIONING },
    { code: "BUSINESS_DEV", name: { fr: "Business Development", en: "Business Development", es: "Desarrollo de negocio", de: "Business Development", it: "Business Development", nl: "Business Development", ar: "تطوير الأعمال" },
      positioning: RP_POSITIONING },
    { code: "DIRECTION_COMMERCIALE", name: { fr: "Direction commerciale", en: "Sales Leadership", es: "Dirección comercial", de: "Vertriebsleitung", it: "Direzione commerciale", nl: "Commerciële directie", ar: "الإدارة التجارية" },
      positioning: RP_POSITIONING },
    { code: "VENTE_RETAIL", name: { fr: "Retail / Point de vente", en: "Retail", es: "Retail", de: "Einzelhandel", it: "Retail", nl: "Retail / Verkooppunt", ar: "تجارة التجزئة" },
      positioning: RP_POSITIONING },
  ]},
  { code: "SERVICES", name: { fr: "Services", en: "Services", es: "Servicios", de: "Dienstleistungen", it: "Servizi", nl: "Diensten", ar: "الخدمات" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "CONSEIL", name: { fr: "Conseil", en: "Consulting", es: "Consultoría", de: "Beratung", it: "Consulenza", nl: "Consultancy", ar: "الاستشارات" },
      positioning: RP_POSITIONING },
    { code: "RELATION_CLIENT", name: { fr: "Relation client / Customer Success", en: "Customer Success", es: "Relación cliente", de: "Kundenbetreuung", it: "Customer Success", nl: "Klantrelaties / Customer Success", ar: "نجاح العملاء" },
      positioning: RP_POSITIONING },
    { code: "OPERATIONS", name: { fr: "Opérations", en: "Operations", es: "Operaciones", de: "Operations", it: "Operations", nl: "Operations", ar: "العمليات" },
      positioning: RP_POSITIONING },
    { code: "SERVICES_GENERAUX", name: { fr: "Services généraux", en: "General Services", es: "Servicios generales", de: "Allgemeine Dienste", it: "Servizi generali", nl: "Algemene diensten", ar: "الخدمات العامة" },
      positioning: RP_POSITIONING },
  ]},
  { code: "IT", name: { fr: "Informatique & Tech", en: "IT & Technology", es: "Tecnología e IT", de: "IT & Technologie", it: "IT e Tecnologia", nl: "IT & Technologie", ar: "تقنية المعلومات والتكنولوجيا" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "DEV_LOGICIEL", name: { fr: "Développement logiciel", en: "Software Development", es: "Desarrollo de software", de: "Softwareentwicklung", it: "Sviluppo software", nl: "Softwareontwikkeling", ar: "تطوير البرمجيات" },
      positioning: RP_POSITIONING },
    { code: "DATA_IA", name: { fr: "Data / IA / Machine Learning", en: "Data / AI / Machine Learning", es: "Datos / IA / Machine Learning", de: "Data / KI / Machine Learning", it: "Data / IA / Machine Learning", nl: "Data / AI / Machine Learning", ar: "البيانات والذكاء الاصطناعي" },
      positioning: RP_POSITIONING },
    { code: "CYBERSECURITE", name: { fr: "Cybersécurité", en: "Cybersecurity", es: "Ciberseguridad", de: "Cybersicherheit", it: "Cybersecurity", nl: "Cybersecurity", ar: "الأمن السيبراني" },
      positioning: RP_POSITIONING },
    { code: "CLOUD_DEVOPS", name: { fr: "Cloud / DevOps / SRE", en: "Cloud / DevOps / SRE", es: "Cloud / DevOps / SRE", de: "Cloud / DevOps / SRE", it: "Cloud / DevOps / SRE", nl: "Cloud / DevOps / SRE", ar: "السحابة و DevOps" },
      positioning: RP_POSITIONING },
    { code: "ROBOTIQUE_IOT", name: { fr: "Robotique / IoT", en: "Robotics / IoT", es: "Robótica / IoT", de: "Robotik / IoT", it: "Robotica / IoT", nl: "Robotica / IoT", ar: "الروبوتات وإنترنت الأشياء" },
      positioning: RP_POSITIONING },
    { code: "PRODUIT_TECH", name: { fr: "Product Management / UX-UI", en: "Product Management / UX-UI", es: "Product Management / UX-UI", de: "Product Management / UX-UI", it: "Product Management / UX-UI", nl: "Productmanagement / UX-UI", ar: "إدارة المنتجات وتجربة المستخدم" },
      positioning: RP_POSITIONING },
  ]},
  { code: "BTP", name: { fr: "BTP & Construction", en: "Construction", es: "Construcción", de: "Bau", it: "Edilizia", nl: "Bouw & Constructie", ar: "البناء والتشييد" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "CONDUITE_TRAVAUX", name: { fr: "Conduite de travaux", en: "Construction Management", es: "Dirección de obra", de: "Bauleitung", it: "Direzione lavori", nl: "Bouwmanagement", ar: "إدارة أعمال البناء" },
      positioning: RP_POSITIONING },
    { code: "GENIE_CIVIL", name: { fr: "Génie civil", en: "Civil Engineering", es: "Ingeniería civil", de: "Bauingenieurwesen", it: "Ingegneria civile", nl: "Civiele techniek", ar: "الهندسة المدنية" },
      positioning: RP_POSITIONING },
    { code: "ELECTRICITE_BATIMENT", name: { fr: "Électricité bâtiment", en: "Building Electrical", es: "Electricidad de edificios", de: "Gebäudeelektrik", it: "Elettricità edilizia", nl: "Gebouwelektriciteit", ar: "كهرباء المباني" },
      positioning: RP_POSITIONING },
    { code: "CVC_PLOMBERIE", name: { fr: "CVC / Plomberie", en: "HVAC / Plumbing", es: "Climatización / Fontanería", de: "SHK / Gebäudetechnik", it: "HVAC / Idraulica", nl: "HVAC / Loodgieterij", ar: "التكييف والسباكة" },
      positioning: RP_POSITIONING },
    { code: "INGENIERIE_BATIMENT", name: { fr: "Ingénierie bâtiment", en: "Building Engineering", es: "Ingeniería de edificación", de: "Gebäudetechnik", it: "Ingegneria edilizia", nl: "Bouwtechniek", ar: "هندسة المباني" },
      positioning: RP_POSITIONING },
  ]},
  { code: "FINANCE", name: { fr: "Finance", en: "Finance", es: "Finanzas", de: "Finanzen", it: "Finanza", nl: "Financiën", ar: "المالية" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "COMPTABILITE", name: { fr: "Comptabilité", en: "Accounting", es: "Contabilidad", de: "Buchhaltung", it: "Contabilità", nl: "Boekhouding", ar: "المحاسبة" },
      positioning: RP_POSITIONING },
    { code: "CONTROLE_DE_GESTION", name: { fr: "Contrôle de gestion", en: "Financial Controlling", es: "Control de gestión", de: "Controlling", it: "Controllo di gestione", nl: "Management control", ar: "الرقابة الإدارية والمالية" },
      positioning: RP_POSITIONING },
    { code: "AUDIT", name: { fr: "Audit", en: "Audit", es: "Auditoría", de: "Audit", it: "Audit", nl: "Audit", ar: "التدقيق" },
      positioning: RP_POSITIONING },
    { code: "TRESORERIE", name: { fr: "Trésorerie", en: "Treasury", es: "Tesorería", de: "Treasury", it: "Tesoreria", nl: "Treasury", ar: "الخزينة" },
      positioning: RP_POSITIONING },
    { code: "FINTECH", name: { fr: "FinTech", en: "FinTech", es: "FinTech", de: "FinTech", it: "FinTech", nl: "FinTech", ar: "التكنولوجيا المالية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "RH", name: { fr: "Ressources Humaines", en: "Human Resources", es: "Recursos Humanos", de: "Personalwesen", it: "Risorse Umane", nl: "Human Resources", ar: "الموارد البشرية" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "RECRUTEMENT", name: { fr: "Recrutement / Talent Acquisition", en: "Recruitment / Talent Acquisition", es: "Selección / Talent Acquisition", de: "Recruiting / Talent Acquisition", it: "Recruiting / Talent Acquisition", nl: "Recruitment / Talent Acquisition", ar: "التوظيف واكتساب المواهب" },
      positioning: RP_POSITIONING },
    { code: "FORMATION", name: { fr: "Formation / Développement des talents", en: "Learning & Development", es: "Formación / Desarrollo del talento", de: "Weiterbildung / Talententwicklung", it: "Formazione / Sviluppo talenti", nl: "Opleiding / Talentontwikkeling", ar: "التدريب وتطوير المواهب" },
      positioning: RP_POSITIONING },
    { code: "PAIE", name: { fr: "Paie / ADP", en: "Payroll / HR Administration", es: "Nómina / Administración", de: "Lohnabrechnung / HR-Administration", it: "Paghe / Amministrazione", nl: "Salarisadministratie / HR-administratie", ar: "الرواتب وإدارة الموارد البشرية" },
      positioning: RP_POSITIONING },
    { code: "HRBP", name: { fr: "HR Business Partner", en: "HR Business Partner", es: "HR Business Partner", de: "HR Business Partner", it: "HR Business Partner", nl: "HR Business Partner", ar: "شريك أعمال الموارد البشرية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "DIRECTION_EXECUTIVE", name: { fr: "Direction & Haut Management", en: "Executive Leadership", es: "Dirección y Alta Dirección", de: "Geschäftsführung & Top Management", it: "Direzione e Top Management", nl: "Directie & Topmanagement", ar: "الإدارة العليا" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "DIRECTION_GENERALE", name: { fr: "Direction générale / CEO", en: "General Management / CEO", es: "Dirección general / CEO", de: "Geschäftsführung / CEO", it: "Direzione generale / CEO", nl: "Algemene directie / CEO", ar: "الإدارة العامة / الرئيس التنفيذي" },
      positioning: RP_POSITIONING },
    { code: "DIRECTION_FINANCIERE", name: { fr: "Direction financière / CFO", en: "Finance Leadership / CFO", es: "Dirección financiera / CFO", de: "Finanzleitung / CFO", it: "Direzione finanziaria / CFO", nl: "Financiële directie / CFO", ar: "المدير المالي / CFO" },
      positioning: RP_POSITIONING },
    { code: "DIRECTION_RH", name: { fr: "Direction RH / CHRO", en: "HR Leadership / CHRO", es: "Dirección RR. HH. / CHRO", de: "HR-Leitung / CHRO", it: "Direzione HR / CHRO", nl: "HR-directie / CHRO", ar: "مدير الموارد البشرية / CHRO" },
      positioning: RP_POSITIONING },
    { code: "DIRECTION_COMMERCIALE_EXEC", name: { fr: "Direction commerciale / CRO", en: "Sales Leadership / CRO", es: "Dirección comercial / CRO", de: "Vertriebsleitung / CRO", it: "Direzione commerciale / CRO", nl: "Commerciële directie / CRO", ar: "المدير التجاري / CRO" },
      positioning: RP_POSITIONING },
    { code: "DIRECTION_OPERATIONS", name: { fr: "Direction des opérations / COO", en: "Operations Leadership / COO", es: "Dirección de operaciones / COO", de: "Operationsleitung / COO", it: "Direzione operations / COO", nl: "Operationele directie / COO", ar: "مدير العمليات / COO" },
      positioning: RP_POSITIONING },
    { code: "DIRECTION_TECH", name: { fr: "Direction IT / CTO / CIO", en: "Technology Leadership / CTO / CIO", es: "Dirección tecnológica / CTO / CIO", de: "Technologieleitung / CTO / CIO", it: "Direzione tecnologia / CTO / CIO", nl: "Technologiedirectie / CTO / CIO", ar: "المدير التقني / CTO / CIO" },
      positioning: RP_POSITIONING },
    { code: "TRANSFORMATION", name: { fr: "Transformation / Stratégie", en: "Transformation / Strategy", es: "Transformación / Estrategia", de: "Transformation / Strategie", it: "Trasformazione / Strategia", nl: "Transformatie / Strategie", ar: "التحول والاستراتيجية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "INGENIERIE", name: { fr: "Ingénierie & Sciences", en: "Engineering & Science", es: "Ingeniería y Ciencias", de: "Ingenieurwesen & Wissenschaft", it: "Ingegneria e Scienze", nl: "Engineering & Wetenschappen", ar: "الهندسة والعلوم" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "INGENIERIE_MECANIQUE", name: { fr: "Ingénierie mécanique", en: "Mechanical Engineering", es: "Ingeniería mecánica", de: "Maschinenbau", it: "Ingegneria meccanica", nl: "Werktuigbouwkunde", ar: "الهندسة الميكانيكية" },
      positioning: RP_POSITIONING },
    { code: "INGENIERIE_ELECTRIQUE", name: { fr: "Ingénierie électrique", en: "Electrical Engineering", es: "Ingeniería eléctrica", de: "Elektrotechnik", it: "Ingegneria elettrica", nl: "Elektrotechniek", ar: "الهندسة الكهربائية" },
      positioning: RP_POSITIONING },
    { code: "INGENIERIE_ELECTRONIQUE", name: { fr: "Électronique / Systèmes embarqués", en: "Electronics / Embedded Systems", es: "Electrónica / Sistemas embebidos", de: "Elektronik / Embedded Systems", it: "Elettronica / Sistemi embedded", nl: "Elektronica / Embedded Systems", ar: "الإلكترونيات والأنظمة المدمجة" },
      positioning: RP_POSITIONING },
    { code: "INGENIERIE_PROCESS", name: { fr: "Process / Industrial Engineering", en: "Process / Industrial Engineering", es: "Procesos / Ingeniería industrial", de: "Prozess- / Wirtschaftsingenieurwesen", it: "Processi / Ingegneria industriale", nl: "Proces- / Industriële engineering", ar: "هندسة العمليات" },
      positioning: RP_POSITIONING },
    { code: "ROBOTIQUE", name: { fr: "Robotique / Automatisation", en: "Robotics / Automation", es: "Robótica / Automatización", de: "Robotik / Automatisierung", it: "Robotica / Automazione", nl: "Robotica / Automatisering", ar: "الروبوتات والأتمتة" },
      positioning: RP_POSITIONING },
  ]},
  { code: "SANTE", name: { fr: "Santé & Médico-social", en: "Healthcare & Care", es: "Salud y Atención", de: "Gesundheit & Pflege", it: "Sanità e Cura", nl: "Gezondheidszorg & Zorg", ar: "الصحة والرعاية" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "MEDECINS", name: { fr: "Médecins", en: "Medical Doctors", es: "Médicos", de: "Ärzte", it: "Medici", nl: "Artsen", ar: "الأطباء" },
      positioning: RP_POSITIONING },
    { code: "INFIRMIERS", name: { fr: "Infirmiers / Soins", en: "Nursing / Care", es: "Enfermería / Cuidados", de: "Pflege / Betreuung", it: "Infermieristica / Assistenza", nl: "Verpleegkunde / Zorg", ar: "التمريض والرعاية" },
      positioning: RP_POSITIONING },
    { code: "PHARMACIE", name: { fr: "Pharmacie", en: "Pharmacy", es: "Farmacia", de: "Pharmazie", it: "Farmacia", nl: "Farmacie", ar: "الصيدلة" },
      positioning: RP_POSITIONING },
    { code: "PARAMEDICAL", name: { fr: "Paramédical", en: "Allied Health", es: "Paramédico", de: "Gesundheitsfachberufe", it: "Professioni sanitarie", nl: "Paramedische beroepen", ar: "المهن الصحية المساندة" },
      positioning: RP_POSITIONING },
    { code: "SANTE_DIRECTION", name: { fr: "Direction / Management santé", en: "Healthcare Management", es: "Gestión sanitaria", de: "Gesundheitsmanagement", it: "Management sanitario", nl: "Directie / Management gezondheidszorg", ar: "إدارة الرعاية الصحية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "ENERGIE_ENVIRONNEMENT", name: { fr: "Énergie & Environnement", en: "Energy & Environment", es: "Energía y Medio Ambiente", de: "Energie & Umwelt", it: "Energia e Ambiente", nl: "Energie & Milieu", ar: "الطاقة والبيئة" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "ENERGIES_RENOUVELABLES", name: { fr: "Énergies renouvelables", en: "Renewable Energy", es: "Energías renovables", de: "Erneuerbare Energien", it: "Energie rinnovabili", nl: "Hernieuwbare energie", ar: "الطاقة المتجددة" },
      positioning: RP_POSITIONING },
    { code: "TRANSITION_ENERGETIQUE", name: { fr: "Transition énergétique", en: "Energy Transition", es: "Transición energética", de: "Energiewende", it: "Transizione energetica", nl: "Energietransitie", ar: "التحول في الطاقة" },
      positioning: RP_POSITIONING },
    { code: "ENVIRONNEMENT", name: { fr: "Environnement / ESG", en: "Environment / ESG", es: "Medio ambiente / ESG", de: "Umwelt / ESG", it: "Ambiente / ESG", nl: "Milieu / ESG", ar: "البيئة و ESG" },
      positioning: RP_POSITIONING },
    { code: "VEHICULES_ELECTRIQUES", name: { fr: "Mobilité électrique / véhicules autonomes", en: "Electric / Autonomous Vehicles", es: "Movilidad eléctrica / vehículos autónomos", de: "Elektro- / autonome Fahrzeuge", it: "Mobilità elettrica / veicoli autonomi", nl: "Elektrische mobiliteit / autonome voertuigen", ar: "المركبات الكهربائية والمستقلة" },
      positioning: RP_POSITIONING },
  ]},
  { code: "BANQUE_ASSURANCE", name: { fr: "Banque & Assurance", en: "Banking & Insurance", es: "Banca y Seguros", de: "Banken & Versicherungen", it: "Banche e Assicurazioni", nl: "Bankwezen & Verzekeringen", ar: "البنوك والتأمين" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "BANQUE", name: { fr: "Banque", en: "Banking", es: "Banca", de: "Bankwesen", it: "Banche", nl: "Bankwezen", ar: "الخدمات المصرفية" },
      positioning: RP_POSITIONING },
    { code: "ASSURANCE", name: { fr: "Assurance", en: "Insurance", es: "Seguros", de: "Versicherung", it: "Assicurazioni", nl: "Verzekeringen", ar: "التأمين" },
      positioning: RP_POSITIONING },
    { code: "RISQUE_CONFORMITE", name: { fr: "Risques / Compliance / KYC", en: "Risk / Compliance / KYC", es: "Riesgo / Compliance / KYC", de: "Risiko / Compliance / KYC", it: "Rischio / Compliance / KYC", nl: "Risico / Compliance / KYC", ar: "المخاطر والامتثال" },
      positioning: RP_POSITIONING },
  ]},
  { code: "MARKETING_COMMUNICATION", name: { fr: "Marketing & Communication", en: "Marketing & Communications", es: "Marketing y Comunicación", de: "Marketing & Kommunikation", it: "Marketing e Comunicazione", nl: "Marketing & Communicatie", ar: "التسويق والاتصال" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "MARKETING_DIGITAL", name: { fr: "Marketing digital", en: "Digital Marketing", es: "Marketing digital", de: "Digitales Marketing", it: "Marketing digitale", nl: "Digitale marketing", ar: "التسويق الرقمي" },
      positioning: RP_POSITIONING },
    { code: "CRM", name: { fr: "CRM / Customer Marketing", en: "CRM / Customer Marketing", es: "CRM / Marketing cliente", de: "CRM / Kundenmarketing", it: "CRM / Customer Marketing", nl: "CRM / Customer Marketing", ar: "إدارة علاقات العملاء" },
      positioning: RP_POSITIONING },
    { code: "COMMUNICATION", name: { fr: "Communication / Relations publiques", en: "Communications / PR", es: "Comunicación / RR. PP.", de: "Kommunikation / PR", it: "Comunicazione / PR", nl: "Communicatie / PR", ar: "الاتصال والعلاقات العامة" },
      positioning: RP_POSITIONING },
    { code: "PRODUIT_MARQUE", name: { fr: "Produit / Brand", en: "Product / Brand", es: "Producto / Marca", de: "Produkt / Marke", it: "Prodotto / Brand", nl: "Product / Brand", ar: "المنتج والعلامة التجارية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "JURIDIQUE", name: { fr: "Juridique & Compliance", en: "Legal & Compliance", es: "Legal y Compliance", de: "Recht & Compliance", it: "Legale e Compliance", nl: "Juridisch & Compliance", ar: "القانون والامتثال" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "DROIT_AFFAIRES", name: { fr: "Droit des affaires", en: "Business Law", es: "Derecho empresarial", de: "Wirtschaftsrecht", it: "Diritto d'impresa", nl: "Ondernemingsrecht", ar: "قانون الأعمال" },
      positioning: RP_POSITIONING },
    { code: "CONTRACTS", name: { fr: "Contrats", en: "Contracts", es: "Contratos", de: "Verträge", it: "Contratti", nl: "Contracten", ar: "العقود" },
      positioning: RP_POSITIONING },
    { code: "CONFORMITE", name: { fr: "Compliance / RGPD", en: "Compliance / GDPR", es: "Compliance / RGPD", de: "Compliance / DSGVO", it: "Compliance / GDPR", nl: "Compliance / AVG", ar: "الامتثال وحماية البيانات" },
      positioning: RP_POSITIONING },
  ]},
  { code: "TRANSPORT_MOBILITE", name: { fr: "Transport & Mobilité", en: "Transport & Mobility", es: "Transporte y Movilidad", de: "Transport & Mobilität", it: "Trasporti e Mobilità", nl: "Transport & Mobiliteit", ar: "النقل والتنقل" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "TRANSPORT_ROUTIER", name: { fr: "Transport routier", en: "Road Transport", es: "Transporte por carretera", de: "Straßentransport", it: "Trasporto stradale", nl: "Wegtransport", ar: "النقل البري" },
      positioning: RP_POSITIONING },
    { code: "AERIEN", name: { fr: "Aérien", en: "Aviation", es: "Aviación", de: "Luftfahrt", it: "Aviazione", nl: "Luchtvaart", ar: "الطيران" },
      positioning: RP_POSITIONING },
    { code: "MARITIME", name: { fr: "Maritime", en: "Maritime", es: "Marítimo", de: "Maritim", it: "Marittimo", nl: "Maritiem", ar: "النقل البحري" },
      positioning: RP_POSITIONING },
    { code: "FERROVIAIRE", name: { fr: "Ferroviaire", en: "Rail", es: "Ferroviario", de: "Bahn", it: "Ferroviario", nl: "Spoorwegen", ar: "السكك الحديدية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "AGROALIMENTAIRE", name: { fr: "Agroalimentaire & Agriculture", en: "Food & Agriculture", es: "Agroalimentación y Agricultura", de: "Lebensmittel & Landwirtschaft", it: "Agroalimentare e Agricoltura", nl: "Voedingsmiddelen & Landbouw", ar: "الأغذية والزراعة" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "AGRICULTURE", name: { fr: "Agriculture", en: "Agriculture", es: "Agricultura", de: "Landwirtschaft", it: "Agricoltura", nl: "Landbouw", ar: "الزراعة" },
      positioning: RP_POSITIONING },
    { code: "AGRO_PRODUCTION", name: { fr: "Production agroalimentaire", en: "Food Production", es: "Producción alimentaria", de: "Lebensmittelproduktion", it: "Produzione alimentare", nl: "Voedselproductie", ar: "إنتاج الأغذية" },
      positioning: RP_POSITIONING },
    { code: "QUALITE_ALIMENTAIRE", name: { fr: "Qualité / Sécurité alimentaire", en: "Food Quality / Safety", es: "Calidad / Seguridad alimentaria", de: "Lebensmittelqualität / Sicherheit", it: "Qualità / Sicurezza alimentare", nl: "Voedselkwaliteit / Voedselveiligheid", ar: "جودة وسلامة الغذاء" },
      positioning: RP_POSITIONING },
  ]},
  { code: "IMMOBILIER", name: { fr: "Immobilier & Construction patrimoniale", en: "Real Estate", es: "Inmobiliario", de: "Immobilien", it: "Immobiliare", nl: "Vastgoed & Vastgoedontwikkeling", ar: "العقارات" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "TRANSACTION", name: { fr: "Transaction", en: "Real Estate Sales", es: "Transacción", de: "Transaktion", it: "Intermediazione", nl: "Vastgoedtransacties", ar: "المعاملات العقارية" },
      positioning: RP_POSITIONING },
    { code: "GESTION_IMMOBILIERE", name: { fr: "Gestion immobilière", en: "Property Management", es: "Gestión inmobiliaria", de: "Immobilienverwaltung", it: "Gestione immobiliare", nl: "Vastgoedbeheer", ar: "إدارة العقارات" },
      positioning: RP_POSITIONING },
    { code: "ASSET_MANAGEMENT", name: { fr: "Asset / Property Management", en: "Asset / Property Management", es: "Asset / Property Management", de: "Asset / Property Management", it: "Asset / Property Management", nl: "Asset / Property Management", ar: "إدارة الأصول العقارية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "EDUCATION", name: { fr: "Éducation & Formation", en: "Education & Training", es: "Educación y Formación", de: "Bildung & Weiterbildung", it: "Istruzione e Formazione", nl: "Onderwijs & Opleiding", ar: "التعليم والتدريب" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "ENSEIGNEMENT", name: { fr: "Enseignement", en: "Teaching", es: "Enseñanza", de: "Lehre", it: "Insegnamento", nl: "Onderwijs", ar: "التدريس" },
      positioning: RP_POSITIONING },
    { code: "PEDAGOGIE", name: { fr: "Pédagogie / Ingénierie pédagogique", en: "Learning Design", es: "Diseño pedagógico", de: "Lernkonzeption", it: "Progettazione didattica", nl: "Pedagogiek / Onderwijskunde", ar: "التصميم التعليمي" },
      positioning: RP_POSITIONING },
    { code: "FORMATION_PRO", name: { fr: "Formation professionnelle", en: "Professional Training", es: "Formación profesional", de: "Berufliche Weiterbildung", it: "Formazione professionale", nl: "Beroepsopleiding", ar: "التدريب المهني" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNEMENT_SCOLAIRE", name: { fr: "Enseignement scolaire", en: "School education", es: "Educación escolar", de: "Schulbildung", it: "Istruzione scolastica", nl: "Schoolonderwijs", ar: "التعليم المدرسي" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_ECOLES", name: { fr: "Professeur des écoles", en: "Primary school teacher", es: "Maestro de primaria", de: "Grundschullehrkraft", it: "Insegnante primaria", nl: "Leerkracht basisonderwijs", ar: "معلم ابتدائي" },
      positioning: RP_POSITIONING },
    { code: "INSTITUTEUR", name: { fr: "Instituteur / Institutrice", en: "Primary teacher", es: "Maestro / Maestra", de: "Grundschullehrer", it: "Maestro elementare", nl: "Onderwijzer", ar: "معلم" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_MATERNELLE", name: { fr: "Enseignant maternelle", en: "Early-years teacher", es: "Docente infantil", de: "Vorschullehrkraft", it: "Insegnante infanzia", nl: "Leerkracht kleuteronderwijs", ar: "معلم رياض الأطفال" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_PRIMAIRE", name: { fr: "Enseignant primaire", en: "Primary education teacher", es: "Docente primaria", de: "Primarstufenlehrkraft", it: "Insegnante primaria", nl: "Docent primair onderwijs", ar: "معلم التعليم الابتدائي" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_COLLEGE", name: { fr: "Professeur collège", en: "Middle school teacher", es: "Profesor secundaria básica", de: "Lehrkraft Sekundarstufe I", it: "Insegnante secondaria primo grado", nl: "Docent onderbouw", ar: "مدرس إعدادي" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_LYCEE", name: { fr: "Professeur lycée", en: "High school teacher", es: "Profesor de bachillerato", de: "Lehrkraft Sekundarstufe II", it: "Insegnante secondaria superiore", nl: "Docent bovenbouw", ar: "مدرس ثانوي" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_SPECIALISE", name: { fr: "Enseignant spécialisé", en: "Special education teacher", es: "Docente educación especial", de: "Förderschullehrkraft", it: "Insegnante di sostegno", nl: "Leerkracht speciaal onderwijs", ar: "معلم التربية الخاصة" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNEMENT_SUPERIEUR", name: { fr: "Enseignement supérieur", en: "Higher education", es: "Educación superior", de: "Hochschulbildung", it: "Istruzione superiore", nl: "Hoger onderwijs", ar: "التعليم العالي" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_UNIVERSITAIRE", name: { fr: "Enseignant universitaire", en: "University lecturer", es: "Docente universitario", de: "Hochschullehrer", it: "Docente universitario", nl: "Universitair docent", ar: "محاضر جامعي" },
      positioning: RP_POSITIONING },
    { code: "MAITRE_CONFERENCES", name: { fr: "Maître de conférences", en: "Associate professor", es: "Profesor titular", de: "Hochschuldozent", it: "Professore associato", nl: "Universitair hoofddocent", ar: "أستاذ مشارك" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_UNIVERSITES", name: { fr: "Professeur des universités", en: "Full professor", es: "Catedrático", de: "Universitätsprofessor", it: "Professore ordinario", nl: "Hoogleraar", ar: "أستاذ جامعي" },
      positioning: RP_POSITIONING },
    { code: "CHARGE_COURS", name: { fr: "Chargé de cours", en: "Lecturer", es: "Profesor de asignatura", de: "Lehrbeauftragter", it: "Docente a contratto", nl: "Gastdocent", ar: "محاضر" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_CHERCHEUR", name: { fr: "Enseignant-chercheur", en: "Academic researcher and lecturer", es: "Docente investigador", de: "Wissenschaftlicher Mitarbeiter", it: "Ricercatore e docente", nl: "Docent-onderzoeker", ar: "باحث وأستاذ" },
      positioning: RP_POSITIONING },
    { code: "PROF_GRANDE_ECOLE", name: { fr: "Professeur grande école", en: "Business school professor", es: "Profesor de escuela superior", de: "Hochschulprofessor", it: "Docente di grande scuola", nl: "Docent hogeschool", ar: "أستاذ مدرسة عليا" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNEMENT_TECHNIQUE", name: { fr: "Enseignement technique et professionnel", en: "Technical and vocational education", es: "Educación técnica y profesional", de: "Technische und berufliche Bildung", it: "Istruzione tecnica e professionale", nl: "Technisch en beroepsonderwijs", ar: "التعليم التقني والمهني" },
      positioning: RP_POSITIONING },
    { code: "PROF_LYCEE_PRO", name: { fr: "Professeur lycée professionnel", en: "Vocational high school teacher", es: "Profesor formación profesional", de: "Berufsschullehrer", it: "Insegnante istituto professionale", nl: "Docent beroepsonderwijs", ar: "مدرس التعليم المهني" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_CFA", name: { fr: "Enseignant en CFA", en: "Apprenticeship instructor", es: "Docente centro de aprendizaje", de: "Lehrkraft Ausbildungszentrum", it: "Docente centro formazione", nl: "Docent leerwerktraject", ar: "مدرس مركز التدريب" },
      positioning: RP_POSITIONING },
    { code: "FORMATEUR_TECHNIQUE", name: { fr: "Formateur technique", en: "Technical trainer", es: "Formador técnico", de: "Technischer Ausbilder", it: "Formatore tecnico", nl: "Technisch trainer", ar: "مدرب تقني" },
      positioning: RP_POSITIONING },
    { code: "FORMATEUR_APPRENTISSAGE", name: { fr: "Formateur en apprentissage", en: "Apprenticeship trainer", es: "Formador de aprendices", de: "Ausbilder duale Ausbildung", it: "Formatore apprendistato", nl: "Leermeester", ar: "مدرب التلمذة المهنية" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_INFORMATIQUE", name: { fr: "Enseignant informatique", en: "Computer science teacher", es: "Docente informática", de: "Informatiklehrer", it: "Docente informatica", nl: "Docent informatica", ar: "مدرس علوم الحاسوب" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNEMENT_ADAPTE", name: { fr: "Enseignement adapté / inclusif", en: "Inclusive and adapted education", es: "Educación adaptada e inclusiva", de: "Inklusive Bildung", it: "Istruzione inclusiva", nl: "Inclusief onderwijs", ar: "التعليم الدامج" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_ULIS", name: { fr: "Enseignant ULIS", en: "Inclusive education teacher", es: "Docente apoyo inclusivo", de: "Lehrkraft inklusiver Unterricht", it: "Insegnante inclusione", nl: "Leerkracht inclusief onderwijs", ar: "معلم التعليم الدامج" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_FLE", name: { fr: "Enseignant FLE / langues", en: "French as a foreign language teacher", es: "Profesor francés lengua extranjera", de: "Französischlehrer als Fremdsprache", it: "Insegnante francese L2", nl: "Docent Frans vreemde taal", ar: "مدرس الفرنسية لغير الناطقين" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNANT_ADULTES", name: { fr: "Enseignant pour adultes", en: "Adult education teacher", es: "Docente educación adultos", de: "Lehrkraft Erwachsenenbildung", it: "Insegnante adulti", nl: "Docent volwassenenonderwijs", ar: "مدرس تعليم الكبار" },
      positioning: RP_POSITIONING },
    { code: "ENSEIGNEMENTS_ARTISTIQUES_SPORTIFS", name: { fr: "Enseignements artistiques et sportifs", en: "Arts and sports education", es: "Enseñanza artística y deportiva", de: "Kunst- und Sportunterricht", it: "Insegnamenti artistici e sportivi", nl: "Kunst- en sportonderwijs", ar: "التعليم الفني والرياضي" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_MUSIQUE", name: { fr: "Professeur de musique", en: "Music teacher", es: "Profesor de música", de: "Musiklehrer", it: "Insegnante musica", nl: "Muziekdocent", ar: "مدرس موسيقى" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_DANSE", name: { fr: "Professeur de danse", en: "Dance teacher", es: "Profesor de danza", de: "Tanzlehrer", it: "Insegnante danza", nl: "Dansdocent", ar: "مدرس رقص" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_ARTS_PLASTIQUES", name: { fr: "Professeur d'arts plastiques", en: "Visual arts teacher", es: "Profesor artes plásticas", de: "Kunstlehrer", it: "Insegnante arti visive", nl: "Docent beeldende kunst", ar: "مدرس الفنون التشكيلية" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_EPS", name: { fr: "Professeur d'EPS", en: "Physical education teacher", es: "Profesor educación física", de: "Sportlehrer", it: "Insegnante educazione fisica", nl: "Docent lichamelijke opvoeding", ar: "مدرس التربية البدنية" },
      positioning: RP_POSITIONING },
    { code: "EDUCATEUR_SPORTIF", name: { fr: "Éducateur sportif", en: "Sports coach", es: "Educador deportivo", de: "Sporttrainer", it: "Educatore sportivo", nl: "Sportinstructeur", ar: "مدرب رياضي" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_MATHEMATIQUES", name: { fr: "Professeur de mathématiques", en: "Mathematics teacher", es: "Profesor matemáticas", de: "Mathematiklehrer", it: "Insegnante matematica", nl: "Docent wiskunde", ar: "مدرس رياضيات" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_FRANCAIS", name: { fr: "Professeur de français / littérature", en: "French and literature teacher", es: "Profesor francés y literatura", de: "Französisch- und Literaturlehrer", it: "Insegnante francese e letteratura", nl: "Docent Frans en literatuur", ar: "مدرس الفرنسية والأدب" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_HISTOIRE_GEO", name: { fr: "Professeur d'histoire-géographie", en: "History and geography teacher", es: "Profesor historia y geografía", de: "Geschichts- und Geografielehrer", it: "Insegnante storia e geografia", nl: "Docent geschiedenis en aardrijkskunde", ar: "مدرس التاريخ والجغرافيا" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_PHYSIQUE_CHIMIE", name: { fr: "Professeur de physique-chimie", en: "Physics and chemistry teacher", es: "Profesor física y química", de: "Physik- und Chemielehrer", it: "Insegnante fisica e chimica", nl: "Docent natuurkunde en scheikunde", ar: "مدرس الفيزياء والكيمياء" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_SVT_BIOLOGIE", name: { fr: "Professeur SVT / biologie", en: "Biology teacher", es: "Profesor biología", de: "Biologielehrer", it: "Insegnante biologia", nl: "Docent biologie", ar: "مدرس علوم الحياة" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_LANGUES", name: { fr: "Professeur de langues étrangères", en: "Foreign language teacher", es: "Profesor idiomas extranjeros", de: "Fremdsprachenlehrer", it: "Insegnante lingue straniere", nl: "Docent vreemde talen", ar: "مدرس لغات أجنبية" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_ANGLAIS", name: { fr: "Professeur d'anglais", en: "English teacher", es: "Profesor inglés", de: "Englischlehrer", it: "Insegnante inglese", nl: "Docent Engels", ar: "مدرس الإنجليزية" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_ECONOMIE_GESTION", name: { fr: "Professeur d'économie / gestion", en: "Economics and business teacher", es: "Profesor economía y gestión", de: "Wirtschafts- und Managementlehrer", it: "Insegnante economia e gestione", nl: "Docent economie en management", ar: "مدرس الاقتصاد والإدارة" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_PHILOSOPHIE", name: { fr: "Professeur de philosophie", en: "Philosophy teacher", es: "Profesor filosofía", de: "Philosophielehrer", it: "Insegnante filosofia", nl: "Docent filosofie", ar: "مدرس الفلسفة" },
      positioning: RP_POSITIONING },
    { code: "PROFESSEUR_TECHNOLOGIE", name: { fr: "Professeur de technologie / sciences industrielles", en: "Technology and engineering teacher", es: "Profesor tecnología e ingeniería", de: "Technik- und Ingenieurlehrer", it: "Insegnante tecnologia e ingegneria", nl: "Docent techniek en industriële wetenschappen", ar: "مدرس التكنولوجيا والعلوم الصناعية" },
      positioning: RP_POSITIONING }
  ]},
  { code: "PHARMA_BIOTECH", name: { fr: "Pharma, Biotech & Life Sciences", en: "Pharma, Biotech & Life Sciences", es: "Farma, Biotech y Ciencias de la Vida", de: "Pharma, Biotech & Life Sciences", it: "Pharma, Biotech e Life Sciences", nl: "Farmacie, Biotech & Life Sciences", ar: "الأدوية والتكنولوجيا الحيوية" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "PHARMA", name: { fr: "Pharmaceutique", en: "Pharmaceutical", es: "Farmacéutico", de: "Pharma", it: "Farmaceutico", nl: "Farmaceutische sector", ar: "الصناعات الدوائية" },
      positioning: RP_POSITIONING },
    { code: "BIOTECH", name: { fr: "Biotechnologies", en: "Biotechnology", es: "Biotecnología", de: "Biotechnologie", it: "Biotecnologie", nl: "Biotechnologie", ar: "التكنولوجيا الحيوية" },
      positioning: RP_POSITIONING },
    { code: "CLINICAL_RESEARCH", name: { fr: "Recherche clinique", en: "Clinical Research", es: "Investigación clínica", de: "Klinische Forschung", it: "Ricerca clinica", nl: "Klinisch onderzoek", ar: "البحوث السريرية" },
      positioning: RP_POSITIONING },
  ]},
  { code: "LUXE_MODE", name: { fr: "Luxe, Mode & Beauté", en: "Luxury, Fashion & Beauty", es: "Lujo, Moda y Belleza", de: "Luxus, Mode & Beauty", it: "Lusso, Moda e Beauty", nl: "Luxe, Mode & Beauty", ar: "الفخامة والأزياء والجمال" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "LUXE", name: { fr: "Luxe", en: "Luxury", es: "Lujo", de: "Luxus", it: "Lusso", nl: "Luxe", ar: "الفخامة" },
      positioning: RP_POSITIONING },
    { code: "MODE", name: { fr: "Mode", en: "Fashion", es: "Moda", de: "Mode", it: "Moda", nl: "Mode", ar: "الأزياء" },
      positioning: RP_POSITIONING },
    { code: "BEAUTE", name: { fr: "Beauté / Cosmétique", en: "Beauty / Cosmetics", es: "Belleza / Cosmética", de: "Beauty / Kosmetik", it: "Beauty / Cosmetica", nl: "Beauty / Cosmetica", ar: "الجمال ومستحضرات التجميل" },
      positioning: RP_POSITIONING },
  ]},
  { code: "HOTELLERIE_TOURISME", name: { fr: "Hôtellerie, Restauration & Tourisme", en: "Hospitality, Food & Tourism", es: "Hostelería, Restauración y Turismo", de: "Hotellerie, Gastronomie & Tourismus", it: "Ospitalità, Ristorazione e Turismo", nl: "Horeca, Gastronomie & Toerisme", ar: "الضيافة والمطاعم والسياحة" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "HOTELLERIE", name: { fr: "Hôtellerie", en: "Hospitality", es: "Hostelería", de: "Hotellerie", it: "Ospitalità", nl: "Horeca", ar: "الضيافة" },
      positioning: RP_POSITIONING },
    { code: "RESTAURATION", name: { fr: "Restauration", en: "Food Service", es: "Restauración", de: "Gastronomie", it: "Ristorazione", nl: "Gastronomie / Food Service", ar: "المطاعم" },
      positioning: RP_POSITIONING },
    { code: "CASINO", name: { fr: "Casino & Jeux", en: "Casino & Gaming", es: "Casino y Juegos", de: "Casino & Glücksspiel", it: "Casinò e Giochi", nl: "Casino & Gaming", ar: "الكازينو والألعاب" },
      positioning: RP_POSITIONING },
    { code: "TOURISME", name: { fr: "Tourisme / Voyage", en: "Tourism / Travel", es: "Turismo / Viajes", de: "Tourismus / Reisen", it: "Turismo / Viaggi", nl: "Toerisme / Reizen", ar: "السياحة والسفر" },
      positioning: RP_POSITIONING },
  ]},
  { code: "PUBLIC_ASSOCIATIF", name: { fr: "Public, ONG & Associatif", en: "Public, NGO & Nonprofit", es: "Público, ONG y Asociativo", de: "Öffentlicher Sektor, NGO & Nonprofit", it: "Pubblico, ONG e Nonprofit", nl: "Publieke sector, NGO & Non-profit", ar: "القطاع العام والمنظمات غير الربحية" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "ADMINISTRATION_PUBLIQUE", name: { fr: "Administration publique", en: "Public Administration", es: "Administración pública", de: "Öffentliche Verwaltung", it: "Pubblica amministrazione", nl: "Overheidsadministratie", ar: "الإدارة العامة" },
      positioning: RP_POSITIONING },
    { code: "ONG", name: { fr: "ONG / Humanitaire", en: "NGO / Humanitarian", es: "ONG / Humanitario", de: "NGO / Humanitär", it: "ONG / Umanitario", nl: "NGO / Humanitair", ar: "المنظمات غير الحكومية والعمل الإنساني" },
      positioning: RP_POSITIONING },
    { code: "ASSOCIATIF", name: { fr: "Associatif", en: "Nonprofit", es: "Asociativo", de: "Gemeinnützig", it: "Nonprofit", nl: "Non-profit / Verenigingen", ar: "العمل الجمعوي" },
      positioning: RP_POSITIONING },
  ]},

  { code: "NUMERIQUE_SERVICES_EN_LIGNE_LANGUES", name: { fr: "Métiers du numérique, des services en ligne & des langues", en: "Digital, Online Services & Languages", es: "Profesiones digitales, servicios en línea e idiomas", de: "Digitale Berufe, Online-Dienste & Sprachen", it: "Professioni digitali, servizi online e lingue", nl: "Digitale beroepen, onlinediensten & talen", ar: "المهن الرقمية والخدمات عبر الإنترنت واللغات" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "E_COMMERCE", name: { fr: "E-commerce / Marketplaces", en: "E-commerce / Marketplaces", es: "Comercio electrónico / Marketplaces", de: "E-Commerce / Marktplätze", it: "E-commerce / Marketplace", nl: "E-commerce / Marktplaatsen", ar: "التجارة الإلكترونية والأسواق الرقمية" }, positioning: RP_POSITIONING },
    { code: "SERVICES_NUMERIQUES", name: { fr: "Services en ligne / Gestion de plateformes", en: "Online Services / Platform Management", es: "Servicios en línea / Gestión de plataformas", de: "Onlinedienste / Plattformmanagement", it: "Servizi online / Gestione piattaforme", nl: "Onlinediensten / Platformbeheer", ar: "الخدمات عبر الإنترنت وإدارة المنصات" }, positioning: RP_POSITIONING },
    { code: "AUTOMATISATION_IA", name: { fr: "Intelligence artificielle / Automatisation", en: "Artificial Intelligence / Automation", es: "Inteligencia artificial / Automatización", de: "Künstliche Intelligenz / Automatisierung", it: "Intelligenza artificiale / Automazione", nl: "Kunstmatige intelligentie / Automatisering", ar: "الذكاء الاصطناعي والأتمتة" }, positioning: RP_POSITIONING },
    { code: "CREATION_NUMERIQUE", name: { fr: "Création numérique / UX-UI / Contenus", en: "Digital Creation / UX-UI / Content", es: "Creación digital / UX-UI / Contenidos", de: "Digitale Kreation / UX-UI / Inhalte", it: "Creazione digitale / UX-UI / Contenuti", nl: "Digitale creatie / UX-UI / Content", ar: "الإبداع الرقمي وتجربة المستخدم والمحتوى" }, positioning: RP_POSITIONING },
    { code: "TRADUCTION_PRO", name: { fr: "Traduction professionnelle / Localisation", en: "Professional Translation / Localization", es: "Traducción profesional / Localization", de: "Professionelle Übersetzung / Lokalisierung", it: "Traduzione professionale / Localizzazione", nl: "Professionele vertaling / Lokalisatie", ar: "الترجمة المهنية وتوطين المحتوى" }, positioning: RP_POSITIONING },
    { code: "INTERPRETARIAT", name: { fr: "Interprétariat / Conférence / Visioconférence", en: "Interpreting / Conference / Video Remote", es: "Interpretación / Conferencias / Videoconferencia", de: "Dolmetschen / Konferenz / Videokonferenz", it: "Interpretariato / Conferenze / Videoconferenza", nl: "Tolken / Conferenties / Videoconferentie", ar: "الترجمة الشفوية والمؤتمرات والاجتماعات المرئية" }, positioning: RP_POSITIONING },
    { code: "LANGUE_DES_SIGNES", name: { fr: "Interprétariat en langue des signes", en: "Sign Language Interpreting", es: "Interpretación en lengua de signos", de: "Gebärdensprachdolmetschen", it: "Interpretariato in lingua dei segni", nl: "Gebarentaaltolken", ar: "ترجمة لغة الإشارة" }, positioning: RP_POSITIONING },
    { code: "RELECTURE_TRANSCRIPTION", name: { fr: "Relecture / Correction / Transcription", en: "Proofreading / Editing / Transcription", es: "Corrección / Revisión / Transcripción", de: "Korrektur / Lektorat / Transkription", it: "Revisione / Correzione / Trascrizione", nl: "Redactie / Correctie / Transcriptie", ar: "التدقيق والتحرير والتفريغ" }, positioning: RP_POSITIONING },
  ]},

  { code: "CASINOS_JEUX", name: { fr: "Casinos & jeux", en: "Casinos & Gaming", es: "Casinos y juegos", de: "Casinos & Glücksspiel", it: "Casinò e giochi", nl: "Casino's & gaming", ar: "الكازينوهات والألعاب" },
    positioning: RP_POSITIONING, subcategories: [
    { code: "CASINO_CROUPIER", name: { fr: "Croupier", en: "Croupier / Dealer", es: "Crupier", de: "Croupier", it: "Croupier", nl: "Croupier", ar: "موزع ألعاب" }, positioning: RP_POSITIONING },
    { code: "CASINO_CHEF_TABLE", name: { fr: "Chef de table", en: "Table Games Supervisor", es: "Jefe de mesa", de: "Tischchef", it: "Capo tavolo", nl: "Tafelchef", ar: "مشرف طاولة الألعاب" }, positioning: RP_POSITIONING },
    { code: "CASINO_INSPECTEUR_JEUX", name: { fr: "Inspecteur / superviseur de jeux", en: "Gaming Inspector / Supervisor", es: "Inspector / supervisor de juegos", de: "Spieleinspektor / Supervisor", it: "Ispettore / supervisore giochi", nl: "Spelinspecteur / supervisor", ar: "مفتش / مشرف ألعاب" }, positioning: RP_POSITIONING },
    { code: "CASINO_RESPONSABLE_JEUX", name: { fr: "Responsable des jeux", en: "Gaming Operations Manager", es: "Responsable de juegos", de: "Leiter Spielbetrieb", it: "Responsabile giochi", nl: "Manager spelactiviteiten", ar: "مدير عمليات الألعاب" }, positioning: RP_POSITIONING },
    { code: "CASINO_TECHNICIEN_MACHINES", name: { fr: "Technicien machines à sous", en: "Slot Machine Technician", es: "Técnico de máquinas tragamonedas", de: "Automatentechniker", it: "Tecnico slot machine", nl: "Technicus speelautomaten", ar: "فني آلات القمار" }, positioning: RP_POSITIONING },
    { code: "CASINO_TECHNICIEN_JEUX_ELECTRONIQUES", name: { fr: "Technicien jeux électroniques", en: "Electronic Gaming Technician", es: "Técnico de juegos electrónicos", de: "Techniker für elektronische Spiele", it: "Tecnico giochi elettronici", nl: "Technicus elektronische spellen", ar: "فني الألعاب الإلكترونية" }, positioning: RP_POSITIONING },
    { code: "CASINO_TECHNICIEN_TABLES_ELECTRONIQUES", name: { fr: "Technicien tables électroniques", en: "Electronic Table Games Technician", es: "Técnico de mesas electrónicas", de: "Techniker für elektronische Spieltische", it: "Tecnico tavoli elettronici", nl: "Technicus elektronische speeltafels", ar: "فني طاولات الألعاب الإلكترونية" }, positioning: RP_POSITIONING },
    { code: "CASINO_PARC_MACHINES", name: { fr: "Responsable parc machines", en: "Gaming Machines Manager", es: "Responsable de parque de máquinas", de: "Leiter Spielautomatenpark", it: "Responsabile parco macchine", nl: "Manager speelautomatenpark", ar: "مسؤول أجهزة الألعاب" }, positioning: RP_POSITIONING },
    { code: "CASINO_CAISSE_CHANGE", name: { fr: "Caissier / changeur", en: "Casino Cashier / Cashier-Cage", es: "Cajero / cambista", de: "Kassierer / Geldwechsler", it: "Cassiere / cambista", nl: "Kassier / wisselaar", ar: "أمين صندوق / صراف" }, positioning: RP_POSITIONING },
    { code: "CASINO_RESPONSABLE_CAISSE", name: { fr: "Responsable caisse", en: "Cash Desk Manager", es: "Responsable de caja", de: "Leiter Kasse", it: "Responsabile cassa", nl: "Hoofd kassa", ar: "مدير الصندوق" }, positioning: RP_POSITIONING },
    { code: "CASINO_ACCUEIL_VIP", name: { fr: "Accueil VIP / fidélisation", en: "VIP Host / Player Relations", es: "Atención VIP / fidelización", de: "VIP-Betreuung / Kundenbindung", it: "Accoglienza VIP / fidelizzazione", nl: "VIP-host / klantenbinding", ar: "استقبال كبار العملاء والولاء" }, positioning: RP_POSITIONING },
    { code: "CASINO_SECURITE_SURVEILLANCE", name: { fr: "Sécurité / surveillance vidéo", en: "Security / CCTV Surveillance", es: "Seguridad / videovigilancia", de: "Sicherheit / Videoüberwachung", it: "Sicurezza / videosorveglianza", nl: "Beveiliging / cameratoezicht", ar: "الأمن / المراقبة بالفيديو" }, positioning: RP_POSITIONING },
    { code: "CASINO_CONFORMITE_KYC", name: { fr: "Conformité / KYC / prévention de la fraude", en: "Compliance / KYC / Fraud Prevention", es: "Cumplimiento / KYC / prevención del fraude", de: "Compliance / KYC / Betrugsprävention", it: "Compliance / KYC / prevenzione frodi", nl: "Compliance / KYC / fraudepreventie", ar: "الامتثال والتحقق من الهوية ومكافحة الاحتيال" }, positioning: RP_POSITIONING },
    { code: "CASINO_HOSPITALITE", name: { fr: "Restauration / hospitalité", en: "Food & Beverage / Hospitality", es: "Restauración / hospitalidad", de: "Gastronomie / Hospitality", it: "Ristorazione / ospitalità", nl: "Horeca / hospitality", ar: "المطاعم والضيافة" }, positioning: RP_POSITIONING },
    { code: "CASINO_DIRECTION", name: { fr: "Direction / management de casino", en: "Casino Director / Management", es: "Dirección / gestión de casino", de: "Casinoleitung / Management", it: "Direzione / gestione casinò", nl: "Casino-directie / management", ar: "إدارة الكازينو" }, positioning: RP_POSITIONING },
    { code: "CASINO_IT_RESEAUX", name: { fr: "IT / réseaux / systèmes de casino", en: "Casino IT / Networks / Systems", es: "TI / redes / sistemas de casino", de: "IT / Netzwerke / Casinosysteme", it: "IT / reti / sistemi casinò", nl: "IT / netwerken / casinosystemen", ar: "تقنية المعلومات والشبكات وأنظمة الكازينو" }, positioning: RP_POSITIONING },
    { code: "CASINO_MAINTENANCE_BATIMENT", name: { fr: "Maintenance bâtiment et équipements", en: "Facilities & Equipment Maintenance", es: "Mantenimiento de edificios y equipos", de: "Gebäude- und Anlagenwartung", it: "Manutenzione edifici e attrezzature", nl: "Onderhoud gebouwen en apparatuur", ar: "صيانة المباني والمعدات" }, positioning: RP_POSITIONING },
    { code: "CASINO_FONCTIONS_SUPPORT", name: { fr: "RH / finance / marketing / événementiel", en: "HR / Finance / Marketing / Events", es: "RR. HH. / finanzas / marketing / eventos", de: "Personal / Finanzen / Marketing / Events", it: "HR / finanza / marketing / eventi", nl: "HR / financiën / marketing / evenementen", ar: "الموارد البشرية والمالية والتسويق والفعاليات" }, positioning: RP_POSITIONING },
  ]},

];

export const RP_TOP_SECTORS = RP_TAXONOMY.map(({ code, name }) => ({ code, name }));

/**
 * Source unique de la taxonomie publique et des espaces connectés.
 *
 * Règles (Lot 4 Pôle 1) :
 * - Les surfaces publiques (accueil, offres), les profils candidats et les
 *   espaces professionnels échangent uniquement des CODES taxonomiques
 *   (ex. "INDUSTRIE", "PRODUCTION"), jamais des identifiants de base de
 *   données. La résolution code -> ligne JobCategory reste côté serveur.
 * - Les libellés existent dans les 7 langues supportées ; tout repli est
 *   explicite (français), jamais un libellé inventé.
 */
export const TAXONOMY_LOCALES = ["fr", "en", "es", "de", "it", "ar", "nl"] as const;
export type TaxonomyLocale = (typeof TAXONOMY_LOCALES)[number];

/**
 * Secteurs visibles publiquement, dans un ordre stable et identique sur
 * l'accueil et la page offres. Ce sont uniquement des codes de secteurs
 * racines de RP_TAXONOMY (jamais une sous-catégorie comme AGRICULTURE,
 * rattachée à AGROALIMENTAIRE).
 */
export const PUBLIC_SECTOR_CODES = [
  "INDUSTRIE",
  "LOGISTIQUE",
  "COMMERCE",
  "SERVICES",
  "IT",
  "BTP",
  "AGROALIMENTAIRE",
] as const;

export function normalizeTaxonomyLocale(locale: string | null | undefined): TaxonomyLocale {
  const candidate = (locale ?? "fr").toLowerCase().slice(0, 2);
  return (TAXONOMY_LOCALES as readonly string[]).includes(candidate)
    ? (candidate as TaxonomyLocale)
    : "fr";
}

export function getTaxonomyLabel(name: Record<string, string>, locale: string | null | undefined): string {
  const normalized = normalizeTaxonomyLocale(locale);
  return name[normalized] ?? name.fr ?? Object.values(name)[0] ?? "";
}

export function getTaxonomyPositioning(locale: string | null | undefined): string {
  return getTaxonomyLabel(RP_POSITIONING, locale);
}

export function findTaxonomySector(code: string | null | undefined): TaxonomyNode | null {
  if (!code) return null;
  return RP_TAXONOMY.find((sector) => sector.code === code) ?? null;
}

export function findTaxonomySubcategory(
  sectorCode: string | null | undefined,
  subcategoryCode: string | null | undefined,
): TaxonomyNode["subcategories"][number] | null {
  const sector = findTaxonomySector(sectorCode);
  if (!sector || !subcategoryCode) return null;
  return sector.subcategories.find((sub) => sub.code === subcategoryCode) ?? null;
}

export function isTaxonomySectorCode(code: string | null | undefined): boolean {
  return findTaxonomySector(code) !== null;
}

/**
 * Validation structurelle d'une sélection en codes. L'existence, l'activité
 * et le rattachement parent/enfant sont vérifiés côté serveur contre
 * JobCategory (voir lib/taxonomy/resolve.ts), fail-closed.
 */
export function validateTaxonomyCodeSelection(
  sectorCode: string | null | undefined,
  subcategoryCodes: readonly string[] = [],
): { ok: true } | { ok: false; error: string } {
  if (subcategoryCodes.length > 0 && !sectorCode) {
    return { ok: false, error: "Sélectionner des sous-catégories requiert une catégorie principale." };
  }
  if (new Set(subcategoryCodes).size !== subcategoryCodes.length) {
    return { ok: false, error: "Une ou plusieurs sous-catégories sélectionnées sont invalides." };
  }
  return { ok: true };
}

export type PublicSectorCard = {
  code: string;
  name: string;
  positioning: string;
  subcategories: Array<{ code: string; name: string }>;
};

/** Cartes secteurs publiques, identiques accueil/offres, libellés localisés. */
export function getPublicSectors(locale: string | null | undefined): PublicSectorCard[] {
  return PUBLIC_SECTOR_CODES.map((code) => findTaxonomySector(code))
    .filter((sector): sector is TaxonomyNode => sector !== null)
    .map((sector) => ({
      code: sector.code,
      name: getTaxonomyLabel(sector.name, locale),
      positioning: getTaxonomyPositioning(locale),
      subcategories: sector.subcategories.map((sub) => ({
        code: sub.code,
        name: getTaxonomyLabel(sub.name, locale),
      })),
    }));
}

/** Options secteur/sous-catégorie pour profils et espaces pro (codes seuls). */
export function getTaxonomyOptions(locale: string | null | undefined) {
  return RP_TAXONOMY.map((sector) => ({
    code: sector.code,
    name: getTaxonomyLabel(sector.name, locale),
    subcategories: sector.subcategories.map((sub) => ({
      code: sub.code,
      name: getTaxonomyLabel(sub.name, locale),
    })),
  }));
}
