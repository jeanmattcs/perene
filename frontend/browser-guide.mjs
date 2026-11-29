const scenario=process.argv[2]??'A';
process.argv[2]=scenario;
process.argv[3]='free';
await import('./browser-unified.mjs');
