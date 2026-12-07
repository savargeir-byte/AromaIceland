import { contentPage } from '../_lib/content-page';

const page = contentPage('payment', '/payment');

export const generateMetadata = page.generateMetadata;
export default page.ContentPage;
