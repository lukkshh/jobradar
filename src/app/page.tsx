import { appConfig } from '@/core/config/app';
export default function Home() {
  return (
    <main>
      <h1>{appConfig.name}</h1>
      <p>Georgian job aggregation.</p>
    </main>
  );
}
