import { zip } from 'zip-a-folder';

const main = async () => {
  await zip('./dist', './extension.zip');
};

main();