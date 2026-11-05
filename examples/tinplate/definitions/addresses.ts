// Every Tinplate address, written once. Made up: example.com is reserved for examples.

export const WEBSITE_URL = "https://tinplate.example.com/";
export const REPOSITORY_URL = "https://code.example.com/tinplate";
export const RAW_URL = "https://code.example.com/tinplate/raw/";
export const STORYBOOK_URL = `${WEBSITE_URL}storybook/`;
export const AI_FILES_URL = `${WEBSITE_URL}ai/`;
export const FIGMA_FILE_URL = "https://figma.example.com/design/TINPLATE0/Tinplate";
export const FIGMA_COMMUNITY_URL = "https://figma.example.com/community/file/0000/tinplate";

/** Where a release's React package tarball is downloaded. */
export const packageUrl = (version: string) => `${REPOSITORY_URL}/releases/${version}/tinplate-react-${version}.tgz`;
