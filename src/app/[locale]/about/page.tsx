import { contentPage } from '../_lib/content-page';

const page = contentPage('about', '/about');

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
