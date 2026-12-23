import React from 'react';
import {useActiveVersion} from '@docusaurus/plugin-content-docs/client';
import MDXA from '@theme-original/MDXComponents/A';

export default function A({href, ...props}) {
  const version = useActiveVersion();
  if (version && href?.startsWith('https://github.com/ergogen/ergogen/')) {
    href = href.replace(/\/(tree|blob)\/[^/]+\//, `/$1/v${version.label}/`);
  }
  return <MDXA {...props} href={href} />;
}
