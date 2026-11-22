const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { readdirSync } = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');
const { runConcurrency, runEchoConcurrency } = require('./concurrency.cjs');

const exec = promisify(execFile);
const [psql, dataDirectory, mode = 'all'] = process.argv.slice(2);
const database = 'pond_p26_isolated';
const port = '55426';
const root = path.resolve(__dirname, '../../../supabase/migrations');

assert(psql && dataDirectory && process.env.PGPASSWORD, '需要隔离实例的 psql 路径、数据目录和临时密码');
const args = ['-X', '-w', '-h', '127.0.0.1', '-p', port, '-U', 'p26_owner',
  '-d', database, '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'];

async function run(action, name = 'p26-acceptance') {
  try {
    const { stdout } = await exec(psql, [...args, ...action], {
      env: {
        ...process.env, PGAPPNAME: name, PGCLIENTENCODING: 'UTF8',
        PGOPTIONS: '-c statement_timeout=25000 -c lock_timeout=15000 -c plpgsql.check_asserts=on',
      },
      windowsHide: true, timeout: 30000,
    });
    return stdout.trim();
  } catch (error) {
    throw new Error(`${name}\n${error.stderr || error.message}`, { cause: error });
  }
}

const sql = (query, name) => run(['-c', query], name);
const fixture = (filename) => run(['-f', path.join(__dirname, filename)], filename);

function migrationFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return migrationFiles(file);
    return file.endsWith('.sql') ? [file] : [];
  }).sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}

async function apply(files) {
  for (const file of files) {
    const name = path.relative(root, file);
    if (path.basename(file).startsWith('068_')) await fixture('echo-fixtures.sql');
    await run(['-f', file], name);
    console.log(`应用通过 ${name}`);
  }
}

async function main() {
  const [db, role, host, actualPort, actualDirectory, version] = (await sql(
    "select current_database(), current_user, host(inet_server_addr()), inet_server_port(), current_setting('data_directory'), current_setting('server_version')",
  )).split('|');
  const samePath = (directory) => path.resolve(directory).toLowerCase();
  assert.deepEqual([db, role, host, actualPort, samePath(actualDirectory)],
    [database, 'p26_owner', '127.0.0.1', port, samePath(dataDirectory)]);
  console.log(`已核对隔离实例 ${host}:${port}/${db} PostgreSQL ${version}，数据目录 ${actualDirectory}`);

  if (mode === 'baseline' || mode === 'all') {
    const phases = ['0-2', '3', '4', '6', '7', '10', '12', '14', '15', '16', '17', '22', '23'];
    await apply(phases.flatMap((phase) => migrationFiles(path.join(root, `phase-${phase}`))));
  }
  if (mode === 'migrations' || mode === 'all') {
    await apply(migrationFiles(path.join(root, 'phase-26')));
  }
  if (mode === 'cases' || mode === 'all') {
    await fixture('fixtures.sql');
    const cases = [
      ['065 / 067', () => runConcurrency(sql)],
      ...['066', '068', '069'].map((number) => [number, () => fixture(`${number}.sql`)]),
      ['068 并发', () => runEchoConcurrency(sql)],
    ];
    for (const [label, runCase] of cases) {
      try {
        const result = await runCase();
        if (result) console.log(result);
      } catch (error) {
        process.exitCode = 1;
        console.error(`失败 ${label}\n${error.message}`);
      }
    }
  } else if (mode === '068') {
    console.log(await fixture('068.sql'));
  } else {
    assert(['baseline', 'migrations'].includes(mode), `不支持的阶段 ${mode}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
