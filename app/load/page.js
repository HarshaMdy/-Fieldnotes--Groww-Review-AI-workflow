import LoadReviews from '../load-reviews';
import { workerSettings } from '../report-source';
import { filterGroww } from '../groww-filters';

export const metadata = { title: 'Load reviews | Fieldnotes' };

export default async function LoadPage({ searchParams }) {
  const { source } = await searchParams;
  const { preview } = await filterGroww({ weeks: 0, ratings: [] });
  return <LoadReviews
    initialSource={source === 'upload' ? 'upload' : 'example'}
    localAnalysis={process.env.NODE_ENV === 'development' || Boolean(workerSettings())}
    example={{ count: preview.count, dates: preview.dates }}
  />;
}
