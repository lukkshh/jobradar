export type TaxonomyType =
  | 'industries'
  | 'categories'
  | 'specializations'
  | 'roles'
  | 'skills'
  | 'technologies'
  | 'seniority'
  | 'employment'
  | 'arrangements';
export interface Taxon {
  id: string;
  label: { en: string; ka: string };
  aliases: readonly string[];
  parent?: { type: TaxonomyType; id: string };
  ambiguous?: boolean;
}
const item = (
  id: string,
  en: string,
  ka: string,
  aliases: string[] = [],
  ambiguous = false,
): Taxon => ({ id, label: { en, ka }, aliases: [en, ...aliases], ambiguous });

export const taxonomyVersion = '2026-11-29.1';
export const industries: readonly Taxon[] = [
  item('it', 'Information technology', 'საინფორმაციო ტექნოლოგიები', [
    'IT',
    'ინფორმაციული ტექნოლოგიები',
  ]),
  item(
    'software',
    'Software development',
    'პროგრამული უზრუნველყოფის განვითარება',
    ['software engineering'],
  ),
  item('finance', 'Finance and accounting', 'ფინანსები და ბუღალტერია', [
    'finance',
    'financial',
    'accounting',
    'ბუღალტერია',
    'ბუღალტერი',
  ]),
  item('banking', 'Banking and insurance', 'საბანკო საქმე და დაზღვევა', [
    'banking',
    'insurance',
    'ბანკი',
    'დაზღვევა',
  ]),
  item('sales', 'Sales', 'გაყიდვები', ['გაყიდვები', 'გაყიდვების მენეჯერი']),
  item('marketing', 'Marketing and advertising', 'მარკეტინგი და რეკლამა', [
    'marketing',
    'advertising',
    'მარკეტინგი',
  ]),
  item('healthcare', 'Healthcare', 'ჯანდაცვა', [
    'medical',
    'ჯანდაცვა',
    'ექიმი',
  ]),
  item('education', 'Education', 'განათლება', [
    'teacher',
    'განათლება',
    'მასწავლებელი',
  ]),
  item(
    'construction',
    'Construction and engineering',
    'მშენებლობა და ინჟინერია',
    ['construction', 'მშენებლობა', 'ინჟინერი'],
  ),
  item('architecture', 'Architecture', 'არქიტექტურა', [
    'არქიტექტურა',
    'არქიტექტორი',
  ]),
  item('logistics', 'Logistics and transportation', 'ლოგისტიკა და ტრანსპორტი', [
    'logistics',
    'transportation',
    'ლოგისტიკა',
  ]),
  item(
    'hospitality',
    'Hospitality and tourism',
    'სტუმართმოყვარეობა და ტურიზმი',
    ['hotel', 'tourism', 'ტურიზმი'],
  ),
  item('hr', 'Human resources', 'ადამიანური რესურსები', [
    'human resources',
    'recruiter',
    'რეკრუტერი',
  ]),
  item('legal', 'Legal', 'იურიდიული', ['lawyer', 'იურისტი']),
  item('support', 'Customer support', 'მომხმარებელთა მხარდაჭერა', [
    'customer service',
    'მომხმარებელთა მომსახურება',
  ]),
  item('administration', 'Administration', 'ადმინისტრაცია', [
    'administrator',
    'ადმინისტრატორი',
  ]),
  item('manufacturing', 'Manufacturing', 'წარმოება', ['factory', 'წარმოება']),
  item('retail', 'Retail', 'საცალო ვაჭრობა', ['retail', 'საცალო ვაჭრობა']),
  item('security', 'Security', 'უსაფრთხოება', ['security guard', 'დაცვა']),
  item('agriculture', 'Agriculture', 'სოფლის მეურნეობა', [
    'farming',
    'აგრონომი',
  ]),
  item('public-sector', 'Public sector', 'საჯარო სექტორი', [
    'government',
    'საჯარო სამსახური',
  ]),
  item('telecom', 'Telecommunications', 'ტელეკომუნიკაციები', [
    'telecom',
    'ტელეკომუნიკაციები',
  ]),
  item(
    'media',
    'Media and creative industries',
    'მედია და შემოქმედებითი სფერო',
    ['media', 'ჟურნალისტი'],
  ),
  item('other', 'Other and unclassified', 'სხვა და არაკლასიფიცირებული', []),
];
export const categories: readonly Taxon[] = industries.map((entry) => ({
  ...entry,
  parent: { type: 'industries', id: entry.id },
}));
export const roles: readonly Taxon[] = [
  item('frontend', 'Frontend developer', 'ფრონტენდ დეველოპერი', [
    'front-end developer',
    'front end engineer',
    'frontend engineer',
    'ფრონტენდ დეველოპერი',
  ]),
  item('backend', 'Backend developer', 'ბექენდ დეველოპერი', [
    'back-end engineer',
    'backend engineer',
    'ბექენდ დეველოპერი',
  ]),
  item('fullstack', 'Full-stack developer', 'ფულსტეკ დეველოპერი', [
    'full stack',
    'fullstack engineer',
    'full-stack engineer',
    'ფულსტეკ დეველოპერი',
  ]),
  item('mobile', 'Mobile developer', 'მობილური დეველოპერი', [
    'mobile engineer',
    'მობილური დეველოპერი',
  ]),
  item(
    'desktop',
    'Desktop application developer',
    'დესკტოპ აპლიკაციების დეველოპერი',
  ),
  item('game', 'Game developer', 'თამაშების დეველოპერი'),
  item(
    'software-engineer',
    'Software engineer',
    'პროგრამული უზრუნველყოფის ინჟინერი',
  ),
  item('devops', 'DevOps engineer', 'დევოპს ინჟინერი', [
    'devops',
    'დევოპს ინჟინერი',
  ]),
  item('sre', 'Site reliability engineer', 'საიტის საიმედოობის ინჟინერი', [
    'SRE',
  ]),
  item('cloud', 'Cloud engineer', 'ღრუბლოვანი სისტემების ინჟინერი'),
  item('platform', 'Platform engineer', 'პლატფორმის ინჟინერი'),
  item('qa', 'QA engineer', 'ხარისხის უზრუნველყოფის ინჟინერი', [
    'quality assurance engineer',
  ]),
  item('manual-qa', 'Manual QA', 'მანუალური ტესტერი', ['manual tester']),
  item('automation-qa', 'Automation QA', 'ავტომატიზაციის ტესტერი', [
    'automation tester',
    'test automation engineer',
  ]),
  item('data-analyst', 'Data analyst', 'მონაცემთა ანალიტიკოსი', [
    'მონაცემთა ანალიტიკოსი',
  ]),
  item('data-engineer', 'Data engineer', 'მონაცემთა ინჟინერი'),
  item('data-scientist', 'Data scientist', 'მონაცემთა მეცნიერი'),
  item(
    'ml-engineer',
    'Machine learning engineer',
    'მანქანური სწავლების ინჟინერი',
  ),
  item('ai-engineer', 'AI engineer', 'ხელოვნური ინტელექტის ინჟინერი'),
  item('dba', 'Database administrator', 'მონაცემთა ბაზის ადმინისტრატორი', [
    'DBA',
  ]),
  item(
    'cybersecurity',
    'Cybersecurity specialist',
    'კიბერუსაფრთხოების სპეციალისტი',
  ),
  item('network-engineer', 'Network engineer', 'ქსელის ინჟინერი'),
  item('sysadmin', 'System administrator', 'სისტემის ადმინისტრატორი', [
    'sysadmin',
  ]),
  item('it-support', 'IT support', 'IT მხარდაჭერა', [
    'technical support specialist',
  ]),
  item('ui-designer', 'UI designer', 'ინტერფეისის დიზაინერი'),
  item('ux-designer', 'UX designer', 'მომხმარებლის გამოცდილების დიზაინერი'),
  item('product-designer', 'Product designer', 'პროდუქტის დიზაინერი'),
  item('product-manager', 'Product manager', 'პროდუქტის მენეჯერი'),
  item('project-manager', 'Project manager', 'პროექტის მენეჯერი'),
  item('business-analyst', 'Business analyst', 'ბიზნეს ანალიტიკოსი'),
  item(
    'software-architect',
    'Software architect',
    'პროგრამული უზრუნველყოფის არქიტექტორი',
  ),
  item('engineering-manager', 'Engineering manager', 'ინჟინერიის მენეჯერი'),
  item('technical-lead', 'Technical lead', 'ტექნიკური ლიდერი', ['tech lead']),
];
const skillLabelsKa: Record<string, string> = {
  accounting: 'ბუღალტერია',
  'financial-reporting': 'ფინანსური ანგარიშგება',
  sales: 'გაყიდვები',
  negotiation: 'მოლაპარაკება',
  'customer-service': 'მომხმარებელთა მომსახურება',
  communication: 'კომუნიკაცია',
  'project-management': 'პროექტების მართვა',
  'social-media': 'სოციალური მედიის მარკეტინგი',
  'graphic-design': 'გრაფიკული დიზაინი',
  languages: 'ენები',
  certifications: 'პროფესიული სერტიფიკატები',
};
const skill = (
  id: string,
  en: string,
  aliases: string[] = [],
  ambiguous = false,
): Taxon =>
  item(
    id,
    en,
    skillLabelsKa[id] ?? en,
    [...aliases, ...(skillLabelsKa[id] ? [skillLabelsKa[id]] : [])],
    ambiguous,
  );
export const skills: readonly Taxon[] = [
  skill('javascript', 'JavaScript', ['JS']),
  skill('typescript', 'TypeScript', ['TS']),
  skill('csharp', 'C#', ['C Sharp', 'CSharp']),
  skill('java', 'Java'),
  skill('python', 'Python'),
  skill('php', 'PHP'),
  skill('go', 'Go', ['Golang'], true),
  skill('rust', 'Rust'),
  skill('c', 'C', ['C language'], true),
  skill('cpp', 'C++', ['Cpp']),
  skill('kotlin', 'Kotlin'),
  skill('swift', 'Swift'),
  skill('ruby', 'Ruby'),
  skill('dart', 'Dart'),
  skill('sql', 'SQL'),
  skill('react', 'React', ['React.js']),
  skill('nextjs', 'Next.js', ['NextJS', 'Next JS']),
  skill('vue', 'Vue.js', ['Vue']),
  skill('nuxt', 'Nuxt', ['Nuxt.js']),
  skill('angular', 'Angular'),
  skill('svelte', 'Svelte'),
  skill('sveltekit', 'SvelteKit'),
  skill('html', 'HTML'),
  skill('css', 'CSS'),
  skill('tailwind', 'Tailwind CSS', ['Tailwind']),
  skill('redux', 'Redux'),
  skill('zustand', 'Zustand'),
  skill('nodejs', 'Node.js', ['NodeJS', 'Node JS']),
  skill('express', 'Express', ['Express.js']),
  skill('nestjs', 'NestJS'),
  skill('dotnet', '.NET', ['DotNet', '.NET Core']),
  skill('aspnet', 'ASP.NET'),
  skill('aspnet-core', 'ASP.NET Core'),
  skill('entity-framework', 'Entity Framework'),
  skill('spring-boot', 'Spring Boot'),
  skill('django', 'Django'),
  skill('flask', 'Flask'),
  skill('fastapi', 'FastAPI'),
  skill('laravel', 'Laravel'),
  skill('symfony', 'Symfony'),
  skill('rails', 'Ruby on Rails'),
  skill('gin', 'Gin'),
  skill('react-native', 'React Native'),
  skill('expo', 'Expo'),
  skill('flutter', 'Flutter'),
  skill('android', 'Android'),
  skill('ios', 'iOS'),
  skill('swiftui', 'SwiftUI'),
  skill('jetpack-compose', 'Jetpack Compose'),
  skill('postgresql', 'PostgreSQL', ['Postgres']),
  skill('mysql', 'MySQL'),
  skill('sqlserver', 'Microsoft SQL Server', ['SQL Server', 'MSSQL']),
  skill('sqlite', 'SQLite'),
  skill('mongodb', 'MongoDB'),
  skill('redis', 'Redis'),
  skill('oracle', 'Oracle'),
  skill('elasticsearch', 'Elasticsearch'),
  skill('neon', 'Neon'),
  skill('supabase', 'Supabase'),
  skill('docker', 'Docker'),
  skill('kubernetes', 'Kubernetes', ['K8s']),
  skill('aws', 'AWS'),
  skill('azure', 'Azure'),
  skill('gcp', 'Google Cloud', ['GCP']),
  skill('terraform', 'Terraform'),
  skill('ansible', 'Ansible'),
  skill('linux', 'Linux'),
  skill('nginx', 'Nginx'),
  skill('git', 'Git'),
  skill('github-actions', 'GitHub Actions'),
  skill('jenkins', 'Jenkins'),
  skill('cicd', 'CI/CD', ['CI CD']),
  skill('playwright', 'Playwright'),
  skill('cypress', 'Cypress'),
  skill('selenium', 'Selenium'),
  skill('jest', 'Jest'),
  skill('vitest', 'Vitest'),
  skill('phpunit', 'PHPUnit'),
  skill('xunit', 'xUnit'),
  skill('nunit', 'NUnit'),
  skill('postman', 'Postman'),
  skill('pandas', 'Pandas'),
  skill('numpy', 'NumPy'),
  skill('pytorch', 'PyTorch'),
  skill('tensorflow', 'TensorFlow'),
  skill('scikit-learn', 'Scikit-learn', ['sklearn']),
  skill('spark', 'Apache Spark'),
  skill('kafka', 'Apache Kafka'),
  skill('llm', 'Large language models', ['LLM', 'LLMs']),
  skill('machine-learning', 'Machine learning'),
  skill('excel', 'Microsoft Excel', ['Excel']),
  skill('accounting', 'Accounting', ['ბუღალტერია']),
  skill('financial-reporting', 'Financial reporting'),
  skill('sales', 'Sales', ['გაყიდვები']),
  skill('negotiation', 'Negotiation'),
  skill('customer-service', 'Customer service', ['მომხმარებელთა მომსახურება']),
  skill('communication', 'Communication'),
  skill('project-management', 'Project management'),
  skill('seo', 'SEO'),
  skill('social-media', 'Social media marketing'),
  skill('graphic-design', 'Graphic design'),
  skill('autocad', 'AutoCAD'),
  skill('figma', 'Figma'),
  skill('photoshop', 'Adobe Photoshop', ['Photoshop']),
  skill('languages', 'Languages'),
  skill('certifications', 'Industry-specific certifications'),
];
export const technologies: readonly Taxon[] = skills.slice(
  0,
  skills.findIndex((entry) => entry.id === 'excel'),
);
export const softwareRoleIds = new Set([
  'frontend',
  'backend',
  'fullstack',
  'mobile',
  'desktop',
  'game',
  'software-engineer',
  'software-architect',
]);
export const technicalRoleIds = new Set([
  ...softwareRoleIds,
  'devops',
  'sre',
  'cloud',
  'platform',
  'qa',
  'manual-qa',
  'automation-qa',
  'data-engineer',
  'ml-engineer',
  'ai-engineer',
  'dba',
  'cybersecurity',
  'network-engineer',
  'sysadmin',
  'it-support',
]);
export const specializations: readonly Taxon[] = roles.map((entry) => ({
  ...entry,
  ...(technicalRoleIds.has(entry.id)
    ? {
        parent: {
          type: 'categories' as const,
          id: softwareRoleIds.has(entry.id) ? 'software' : 'it',
        },
      }
    : {}),
}));
export const seniority: readonly Taxon[] = [
  item('internship', 'Internship', 'სტაჟირება', ['intern', 'სტაჟიორი']),
  item('trainee', 'Trainee', 'სტაჟიორი'),
  item('entry', 'Entry level', 'საწყისი დონე', ['entry-level']),
  item('junior', 'Junior', 'ჯუნიორი', ['ჯუნიორი', 'უმცროსი']),
  item('mid', 'Mid-level', 'საშუალო დონე', [
    'middle',
    'mid level',
    'საშუალო დონე',
  ]),
  item('senior', 'Senior', 'სენიორი', ['სენიორი', 'უფროსი']),
  item('lead', 'Lead', 'ლიდერი', ['team lead', 'ლიდერი']),
  item('staff', 'Staff', 'სტაფი'),
  item('principal', 'Principal', 'პრინციპალი'),
  item('manager', 'Manager', 'მენეჯერი', ['მენეჯერი']),
  item('director', 'Director', 'დირექტორი', ['დირექტორი']),
  item('executive', 'Executive', 'აღმასრულებელი', ['აღმასრულებელი']),
];
export const employment: readonly Taxon[] = [
  item('full-time', 'Full-time', 'სრული განაკვეთი', [
    'full time',
    'სრული განაკვეთი',
  ]),
  item('part-time', 'Part-time', 'ნახევარი განაკვეთი', [
    'part time',
    'ნახევარი განაკვეთი',
    'არასრული განაკვეთი',
  ]),
  item('contract', 'Contract', 'კონტრაქტი', ['კონტრაქტი']),
  item('freelance', 'Freelance', 'ფრილანსი', ['ფრილანსი']),
  item('temporary', 'Temporary', 'დროებითი', ['დროებითი']),
  item('internship', 'Internship', 'სტაჟირება', ['სტაჟირება']),
  item('seasonal', 'Seasonal', 'სეზონური', ['სეზონური']),
];
export const arrangements: readonly Taxon[] = [
  item('on-site', 'On-site', 'ადგილზე', [
    'onsite',
    'office based',
    'ოფისში',
    'ადგილზე',
  ]),
  item('hybrid', 'Hybrid', 'ჰიბრიდული', ['ჰიბრიდული']),
  item('remote', 'Remote', 'დისტანციური', [
    'work from home',
    'დისტანციური',
    'სახლიდან მუშაობა',
  ]),
];
export const taxonomy: Record<TaxonomyType, readonly Taxon[]> = {
  industries,
  categories,
  specializations,
  roles,
  skills,
  technologies,
  seniority,
  employment,
  arrangements,
};
export function getTaxon(type: TaxonomyType, id: string): Taxon | undefined {
  return taxonomy[type].find((item) => item.id === id);
}
