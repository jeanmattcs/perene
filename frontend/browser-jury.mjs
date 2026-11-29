const scenario=process.argv[2]??'A';
process.argv[2]=scenario;
process.argv[3]='guided';
await import('./browser-unified.mjs');
