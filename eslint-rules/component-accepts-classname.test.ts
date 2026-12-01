import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';
import rule from './component-accepts-classname.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } }, ecmaVersion: 2022, sourceType: 'module' },
});

describe('local/component-accepts-classname', () => {
  tester.run('component-accepts-classname', rule, {
    valid: [
      'export function A({ className }) { return <div className={className} />; }',
      'export function A({ title, ...props }) { return <div {...props}>{title}</div>; }',
      'export const A = ({ className, x }) => <div className={className}>{x}</div>;',
      'export function A(props) { return <div {...props} />; }',
      'function Internal() { return <div />; }\nexport const x = 1;',
      'export function helper() { return 1; }',
      'export function lower({ a }) { return 1 + a; }',
      { code: 'export function HomeView() { return <div />; }', options: [{ ignoreSuffix: 'View' }] },
    ],
    invalid: [
      { code: 'export function A({ title }) { return <div>{title}</div>; }', errors: [{ messageId: 'missing' }] },
      { code: 'export const A = () => <div />;', errors: [{ messageId: 'missing' }] },
      { code: 'function A({ x }) { return <p>{x}</p>; }\nexport { A };', errors: [{ messageId: 'missing' }] },
      { code: 'export default function A() { return <></>; }', errors: [{ messageId: 'missing' }] },
      { code: 'export function HomeView() { return <div />; }', errors: [{ messageId: 'missing' }] },
    ],
  });
});
