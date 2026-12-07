import { contentPage } from '../_lib/content-page';

const page = contentPage('terms', '/terms');

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
