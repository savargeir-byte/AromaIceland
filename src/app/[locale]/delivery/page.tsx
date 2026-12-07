import { contentPage } from '../_lib/content-page';

const page = contentPage('delivery', '/delivery');

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
