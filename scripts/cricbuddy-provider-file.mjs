import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const requestedProviderFile=path.join(path.dirname(root),'crckclub.local','private','cricbuddy-providers.local.env');
export function cricbuddyProviderFile(){return fs.existsSync(requestedProviderFile)?requestedProviderFile:path.join(root,'.local','private','cricbuddy-providers.local.env');}
