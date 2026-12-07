import { contentPage } from '../_lib/content-page';

const page = contentPage('privacy', '/privacy');

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
