import { contentPage } from '../_lib/content-page';

const page = contentPage('cookies', '/cookies');

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
