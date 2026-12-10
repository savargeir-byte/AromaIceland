import { useMediaIndex } from '@sanity/ui';

/** Below this Sanity media index the phone layout is used (index 2 starts at 600 px). */
const PHONE_MAX_MEDIA_INDEX = 1;

/** True on phones (< 600 px): the owner tools switch to their mobile layout (M10.9). */
export const useIsPhone = () => useMediaIndex() <= PHONE_MAX_MEDIA_INDEX;
