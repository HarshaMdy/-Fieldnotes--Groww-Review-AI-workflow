import { filterGroww } from '../../groww-filters';
import { readFilters } from '../../review-csv';

export async function GET(request) {
  try {
    const params = new URL(request.url).searchParams;
    const { preview } = await filterGroww(readFilters(params.get('weeks') ?? '0', params.get('ratings') ?? ''));
    return Response.json(preview);
  } catch (error) {
    return Response.json({ message: error.message }, { status: 400 });
  }
}
