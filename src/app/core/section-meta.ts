/** Icon and accent color of each section in the sidebar. */
export const SECTION_META: Record<string, { icon: string; color: string }> = {
  'java-core': { icon: '☕', color: '#e8a33d' },
  'design-patterns': { icon: '🧩', color: '#a371f7' },
  'spring-boot': { icon: '🌱', color: '#3fb950' },
  'rest-apis': { icon: '🔌', color: '#4f8cf7' },
  'java-architecture': { icon: '🏛️', color: '#2fb6a4' },
  databases: { icon: '🗄️', color: '#e5534b' },
  testing: { icon: '🧪', color: '#56b6f0' },
  security: { icon: '🔐', color: '#d29922' },
  linux: { icon: '🐧', color: '#c9d1d9' },
  git: { icon: '🌿', color: '#f05133' },
  docker: { icon: '🐳', color: '#2496ed' },
  aws: { icon: '☁️', color: '#ff9900' },
  devops: { icon: '🚀', color: '#f778ba' },
  messaging: { icon: '📨', color: '#ff9f5a' },
  'system-design': { icon: '🗺️', color: '#7ee787' },
  algorithms: { icon: '🧠', color: '#d2a8ff' },
  'english-for-devs': { icon: '💬', color: '#79c0ff' },
};

export function sectionMeta(sectionId: string): { icon: string; color: string } {
  return SECTION_META[sectionId] ?? { icon: '📘', color: '#4f7df3' };
}
