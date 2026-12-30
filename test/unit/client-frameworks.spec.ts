import {describe, expect, it} from 'vitest';

import DotNetNUnitFramework from '../../app/common/renderer/lib/client-frameworks/dotnet-nunit.js';
import JavaJUnit4Framework from '../../app/common/renderer/lib/client-frameworks/java-junit4.js';
import JavaJUnit5Framework from '../../app/common/renderer/lib/client-frameworks/java-junit5.js';
import JsOxygenFramework from '../../app/common/renderer/lib/client-frameworks/js-oxygen.js';
import JsWdIoFramework from '../../app/common/renderer/lib/client-frameworks/js-wdio.js';
import type {ClientFrameworkConstructor} from '../../app/common/renderer/lib/client-frameworks/map.js';
import PythonFramework from '../../app/common/renderer/lib/client-frameworks/python.js';
import RobotFramework from '../../app/common/renderer/lib/client-frameworks/robot.js';
import RubyFramework from '../../app/common/renderer/lib/client-frameworks/ruby.js';

const SERVER_URL = 'http://127.0.0.1:4723';
const SERVER_URL_PARTS = {protocol: 'http', host: '127.0.0.1', port: '4723', path: '/'};
const CAPS = {
  platformName: 'Android',
  'appium:app': null,
  'goog:chromeOptions': {args: ['--headless'], 'mobile-emulation': null},
};
const SCRIPT_ARG = {elementId: null, 'some-key': 'value'};

function buildFramework(Framework: ClientFrameworkConstructor) {
  const framework = new Framework(SERVER_URL, SERVER_URL_PARTS, CAPS);
  framework.actions = [{action: 'executeScript', params: [null, null, 'mobile: test', [SCRIPT_ARG]]}];
  return framework;
}

describe('client-frameworks', function () {
  describe('with null values and non-identifier keys', function () {
    it('should preserve a top-level null script argument in Java and C#', function () {
      const cases: [ClientFrameworkConstructor, string][] = [
        [JavaJUnit4Framework, 'driver.executeScript("mobile: test", (Object) null);'],
        [JavaJUnit5Framework, 'driver.executeScript("mobile: test", (Object) null);'],
        [DotNetNUnitFramework, '_driver.ExecuteScript("mobile: test", (object) null);'],
      ];
      for (const [Framework, expected] of cases) {
        const framework = buildFramework(Framework);
        framework.actions[0].params[3] = [null];
        expect(framework.getCodeString(true)).toContain(expected);
      }
    });

    it('should generate Python code using None', function () {
      const code = buildFramework(PythonFramework).getCodeString(true);
      expect(code).toContain(
        '"appium:app": None,\n\t"goog:chromeOptions": {"args": ["--headless"], "mobile-emulation": None}',
      );
      expect(code).toContain(`driver.execute_script("mobile: test", {"elementId": None, "some-key": "value"})`);
      expect(code).not.toContain('null');
    });

    it('should generate Ruby code using nil and quoted keys', function () {
      const code = buildFramework(RubyFramework).getCodeString(true);
      expect(code).toContain("caps['appium:app'] = nil");
      expect(code).toContain("caps['goog:chromeOptions'] = {args: ['--headless'], 'mobile-emulation': nil}");
      expect(code).toContain(`driver.execute_script 'mobile: test', {elementId: nil, 'some-key': 'value'}`);
    });

    it('should generate Java code using null', function () {
      for (const Framework of [JavaJUnit4Framework, JavaJUnit5Framework]) {
        const code = buildFramework(Framework).getCodeString(true);
        expect(code).toContain('.amend("appium:app", null)');
        expect(code).toContain(
          '.amend("goog:chromeOptions", new HashMap<String, Object>() {{ put("args", Arrays.asList(new Object[] {"--headless"})); put("mobile-emulation", null); }})',
        );
        expect(code).toContain(
          'driver.executeScript("mobile: test", new HashMap<String, Object>() {{ put("elementId", null); put("some-key", "value"); }});',
        );
        expect(code).not.toContain('Map.entry("mobile-emulation", null)');
      }
    });

    it('should keep Map.ofEntries for Java maps without null values', function () {
      const framework = new JavaJUnit5Framework(SERVER_URL, SERVER_URL_PARTS, {
        'appium:options': {noReset: true, nested: {key: 'value'}},
      });
      expect(framework.getCodeString(true)).toContain(
        '.amend("appium:options", Map.ofEntries(Map.entry("noReset", true), Map.entry("nested", Map.ofEntries(Map.entry("key", "value")))))',
      );
    });

    it('should generate C# code using null', function () {
      const code = buildFramework(DotNetNUnitFramework).getCodeString(true);
      expect(code).toContain('options.App = null;');
      expect(code).toContain(
        'options.AddAdditionalAppiumOption("goog:chromeOptions", new Dictionary<string, dynamic> {{"args", new object[] {"--headless"}}, {"mobile-emulation", null}});',
      );
      expect(code).toContain(
        '_driver.ExecuteScript("mobile: test", new Dictionary<string, dynamic> {{"elementId", null}, {"some-key", "value"}});',
      );
    });

    it('should generate Robot code using ${None}', function () {
      const code = buildFramework(RobotFramework).getCodeString(true);
      expect(code).toContain('appium:app=${None}');
      expect(code).toContain('Create Dictionary    elementId=${None}    some-key=value');
    });

    it('should omit a top-level null Robot script argument', function () {
      const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.codeFor_executeScriptWithArgs('mobile: test', [null])).toBe('Execute Script    mobile: test');
    });

    it('should generate JavaScript code using null', function () {
      for (const Framework of [JsWdIoFramework, JsOxygenFramework]) {
        const code = buildFramework(Framework).getCodeString(true);
        expect(code).toContain('"appium:app": null');
        expect(code).toContain('"mobile-emulation": null');
      }
    });
  });

  describe('without null values', function () {
    it('should quote Ruby hash keys that are not identifiers', function () {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {
        'goog:chromeOptions': {mobileEmulation: {'device-name': 'Pixel 7'}},
      });
      expect(framework.getCodeString(true)).toContain(
        `caps['goog:chromeOptions'] = {mobileEmulation: {'device-name': 'Pixel 7'}}`,
      );
    });

    it('should keep Ruby identifier keys unquoted', function () {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {'appium:options': {noReset: true}});
      expect(framework.getCodeString(true)).toContain("caps['appium:options'] = {noReset: true}");
    });
  });

  describe('nested collection values', function () {
    it('should render nullable Java lists in expression contexts for both JUnit variants', function () {
      for (const Framework of [JavaJUnit4Framework, JavaJUnit5Framework]) {
        const framework = new Framework(SERVER_URL, SERVER_URL_PARTS, {});
        expect(framework.getJavaVal([null])).toBe('Arrays.asList(new Object[] {null})');
        expect(framework.getJavaVal([])).toBe('Arrays.asList(new Object[] {})');
        expect(framework.getJavaVal({items: [null, {nested: [true, 7]}]})).toBe(
          'Map.ofEntries(Map.entry("items", Arrays.asList(new Object[] {null, Map.ofEntries(Map.entry("nested", Arrays.asList(new Object[] {true, 7})))})))',
        );
      }
    });

    it('should render heterogeneous C# arrays as nullable object array expressions', function () {
      const framework = new DotNetNUnitFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.getCSharpVal([null, {items: [true, 7]}])).toBe(
        'new object[] {null, new Dictionary<string, dynamic> {{"items", new object[] {true, 7}}}}',
      );
      expect(framework.getCSharpVal([])).toBe('new object[] {}');
    });

    it('should preserve top-level C# array script arguments as one params argument', function () {
      const framework = new DotNetNUnitFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.codeFor_executeScriptWithArgs('mobile: test', [[1, 2]])).toBe(
        '_driver.ExecuteScript("mobile: test", (object) new object[] {1, 2});',
      );
      expect(framework.codeFor_executeScriptWithArgs('mobile: test', ['value'])).toBe(
        '_driver.ExecuteScript("mobile: test", "value");',
      );
      expect(framework.codeFor_executeScriptWithArgs('mobile: test', [{key: 'value'}])).toBe(
        '_driver.ExecuteScript("mobile: test", new Dictionary<string, dynamic> {{"key", "value"}});',
      );
    });

    it('should define nested Robot capability lists and dictionaries before opening the session', function () {
      const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {
        'goog:chromeOptions': {args: ['--headless', null], extra: {flag: true}, none: null},
      });
      const code = framework.getCodeString(true);
      expect(code).toContain('${value0} =    Create List    --headless    ${None}');
      expect(code).toContain('${value1} =    Create Dictionary    flag=${True}');
      expect(code).toContain('${value2} =    Create Dictionary    args=${value0}    extra=${value1}    none=${None}');
      expect(code).toContain('goog:chromeOptions=${value2}');
      expect(code.indexOf('Create List')).toBeLessThan(code.indexOf('Open Application'));
      expect(code).not.toContain('[object Object]');
      expect(framework.getCodeString(true)).toBe(code);
    });

    it('should build nested Robot script arguments recursively without flattening typed values', function () {
      const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {});
      const code = framework.codeFor_executeScriptWithArgs('mobile: test', [{nested: {items: [null, true, 7]}}]);
      expect(code).toContain('${value0} =    Create List    ${None}    ${True}    ${7}');
      expect(code).toContain('${value1} =    Create Dictionary    items=${value0}');
      expect(code).toContain('&{scriptArgument} =    Create Dictionary    nested=${value1}');
      expect(code).toContain('Execute Script    mobile: test    &{scriptArgument}');
      expect(code).not.toContain('[object Object]');
    });
  });

  describe('Robot literal strings', function () {
    it('should keep a single interior space in a script command', function () {
      const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.codeFor_executeScriptWithArgs('mobile: scroll', [{direction: 'down'}])).toBe(
        '&{scriptArgument} =    Create Dictionary    direction=down\n' +
          'Execute Script    mobile: scroll    &{scriptArgument}',
      );
    });

    it('should escape script commands as one literal Robot cell', function () {
      const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {});
      const code = framework.codeFor_executeScriptWithArgs('${command}    #\n\r\t\x7f', [{key: 'value'}]);
      expect(code).toBe(
        '&{scriptArgument} =    Create Dictionary    key=value\n' +
          String.raw`Execute Script    \${command}\x20\x20\x20\x20\#\n\r\t\x7f` +
          '    &{scriptArgument}',
      );
    });

    it.each([
      ['', '${EMPTY}'],
      ['mobile: scroll', 'mobile: scroll'],
      ['alpha  beta', String.raw`alpha\x20\x20beta`],
      [' alpha', String.raw`\x20alpha`],
      ['alpha ', String.raw`alpha\x20`],
      ['alpha\tbeta', String.raw`alpha\tbeta`],
      ['alpha \tbeta', String.raw`alpha\x20\tbeta`],
      ['alpha\t beta', String.raw`alpha\t\x20beta`],
      ['alpha \n beta', String.raw`alpha\x20\n\x20beta`],
      ['alpha \u00a0 beta', String.raw`alpha\x20\xa0\x20beta`],
      ['alpha\x00beta', String.raw`alpha\x00beta`],
      ['😀 beta', '😀 beta'],
      [' alpha    beta ', String.raw`\x20alpha\x20\x20\x20\x20beta\x20`],
      ['line\r\n\tend', String.raw`line\r\n\tend`],
      [String.raw`\new\path`, String.raw`\\new\\path`],
      ['${None} @{items} &{dict} %{HOME}', String.raw`\${None} \@{items} \&{dict} \%{HOME}`],
      ['# comment|a=b', String.raw`\# comment\|a\=b`],
      ['ok\n    Fail    injected', String.raw`ok\n\x20\x20\x20\x20Fail\x20\x20\x20\x20injected`],
    ])('should preserve literal string %j as one inert Robot cell', function (value, expected) {
      const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.getRobotVal(value)).toBe(expected);
    });

    it.each(Array.from({length: 33}, (_, index) => 0x7f + index))(
      'should encode C1/DEL control U+%i as literal data',
      function (code) {
        const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {});
        expect(framework.getRobotVal(String.fromCharCode(code))).toBe(`\\x${code.toString(16)}`);
      },
    );

    it('should escape keys at every dictionary boundary', function () {
      const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {'a=b': {'${None}': ' a=b '}});
      const code = framework.getCodeString(true);
      expect(code).toContain(String.raw`Create Dictionary    \${None}=\x20a\=b\x20`);
      expect(code).toContain('a\\=b=${value0}');
      expect(framework.codeFor_executeScriptWithArgs('mobile: test', [{'a=b': {'': ''}}])).toContain(
        'Create Dictionary    a\\=b=${value0}',
      );
    });
  });

  describe('Robot keyword calls', function () {
    const pointerMove = (x: number, y: number) => ({type: 'pointerMove', duration: 0, x, y});

    it.each([
      [
        'tap',
        [{finger1: [pointerMove(100, 200)]}],
        ['@{finger} =    Create List    ${100}    ${200}', 'Tap With Positions    100ms    ${finger}'],
      ],
      [
        'swipe',
        [{finger1: [pointerMove(100, 800), {type: 'pointerDown', button: 0}, pointerMove(150, 200)]}],
        ['Swipe    start_x=${100}    start_y=${800}    end_x=${150}    end_y=${200}'],
      ],
      [
        'installApp',
        ['/tmp/app.apk'],
        [
          '&{scriptArgument} =    Create Dictionary    app=/tmp/app.apk    appPath=/tmp/app.apk',
          'Execute Script    mobile: installApp    &{scriptArgument}',
        ],
      ],
      [
        'pushFile',
        ['/sdcard/a.txt', 'aGk='],
        [
          String.raw`&{scriptArgument} =    Create Dictionary    remotePath=/sdcard/a.txt    payload=aGk\=`,
          'Execute Script    mobile: pushFile    &{scriptArgument}',
        ],
      ],
    ])('should use the arguments accepted by the library for %s', function (action, params, expected) {
      const framework = new RobotFramework(SERVER_URL, SERVER_URL_PARTS, {});
      framework.actions = [{action, params: [null, null, ...params]}];
      expect(framework.getCodeString()).toBe(`${expected.join('\n')}\n`);
    });
  });

  describe('Ruby hash key escaping', function () {
    it('should keep identifier keys bare and single-quote other keys', function () {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.getRubyKey('noReset')).toBe('noReset');
      expect(framework.getRubyKey('_private')).toBe('_private');
      // A double-quoted Ruby label would evaluate `#{...}` as interpolation.
      expect(framework.getRubyKey('#{$key_evaluated = true}')).toBe(String.raw`'#{$key_evaluated = true}'`);
      // Single-quoted Ruby strings only escape backslashes and apostrophes.
      expect(framework.getRubyKey("a'b")).toBe(String.raw`'a\'b'`);
      expect(framework.getRubyKey('c\\d')).toBe(String.raw`'c\\d'`);
    });

    it('should emit interpolation-looking keys as literal single-quoted symbols', function () {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {
        'goog:chromeOptions': {'#{$key_evaluated = true}': 'value'},
      });
      const code = framework.getCodeString(true);
      expect(code).toContain(String.raw`caps['goog:chromeOptions'] = {'#{$key_evaluated = true}': 'value'}`);
      // The removed JSON.stringify path emitted a double-quoted label, which Ruby evaluates.
      expect(code).not.toContain('"#{$key_evaluated = true}":');
    });

    it('should escape apostrophes and backslashes in generated Ruby keys', function () {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {
        'goog:chromeOptions': {"a'b": 'v1', 'c\\d': 'v2'},
      });
      expect(framework.getCodeString(true)).toContain(
        String.raw`caps['goog:chromeOptions'] = {'a\'b': 'v1', 'c\\d': 'v2'}`,
      );
    });

    it.each([
      ['line\r\nkey', String.raw`"line\r\nkey"`],
      ['line\rkey', String.raw`"line\rkey"`],
      ['line\nkey', String.raw`"line\nkey"`],
      ["line\r\n\\#{$key_evaluated = true}'", String.raw`"line\r\n\\\#{$key_evaluated = true}'"`],
    ])('should preserve line-break bytes without enabling interpolation: %j', function (key, expected) {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.getRubyKey(key)).toBe(expected);
    });

    it('should preserve line-break keys inside nested Ruby hashes and arrays', function () {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {
        'goog:chromeOptions': {nested: [{'line\r\n#{$key_evaluated = true}': null}]},
      });
      expect(framework.getCodeString(true)).toContain(
        String.raw`caps['goog:chromeOptions'] = {nested: [{"line\r\n\#{$key_evaluated = true}": nil}]}`,
      );
    });
  });

  describe('Ruby literal strings', function () {
    it.each([
      ['', "''"],
      ['#{system("id")}', String.raw`'#{system("id")}'`],
      ['#@x #$x', "'#@x #$x'"],
      ["a'b", String.raw`'a\'b'`],
      [String.raw`c\d`, String.raw`'c\\d'`],
      ['line\n#{x}', String.raw`"line\n\#{x}"`],
      ['line\r#@x #$x', String.raw`"line\r\#@x \#$x"`],
      ["line\r\n\\#{x}'", String.raw`"line\r\n\\\#{x}'"`],
      ['a\ud83d\nb', '"a\ud83d\\nb"'],
      ['a\udc00\rb', '"a\udc00\\rb"'],
      ['line\n"quoted"', String.raw`"line\n\"quoted\""`],
    ])('should preserve string value %j without interpolation', function (value, expected) {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {value});
      expect(framework.getRubyVal(value)).toBe(expected);
      expect(framework.getCodeString(true)).toContain(`caps['value'] = ${expected}`);
    });

    it('should keep top-level capability keys and nested values literal', function () {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {
        'a#{x}': '#{system("id")}',
        'line\n#{x}': {items: ["a'b", 'line\n#{x}', 7, true, false, null]},
      });
      const code = framework.getCodeString(true);
      expect(code).toContain(String.raw`caps['a#{x}'] = '#{system("id")}'`);
      expect(code).toContain(String.raw`caps["line\n\#{x}"] = {items: ['a\'b', "line\n\#{x}", 7, true, false, nil]}`);
    });

    it.each([
      ['codeFor_elementSendKeys', ['el1', 0], 'el1[0].send_keys'],
      ['codeFor_executeScriptNoArgs', [], 'driver.execute_script'],
      ['codeFor_switchAppiumContext', [null, null], 'driver.context ='],
      ['codeFor_installApp', [null, null], 'driver.install_app'],
      ['codeFor_isAppInstalled', [null, null], 'is_app_installed = driver.app_installed?'],
      ['codeFor_activateApp', [null, null], 'driver.activate_app'],
      ['codeFor_terminateApp', [null, null], 'driver.terminate_app'],
      ['codeFor_removeApp', [null, null], 'driver.remove_app'],
      ['codeFor_queryAppState', [null, null], 'app_state = driver.query_app_state'],
      ['codeFor_pullFile', [null, null], 'driver.pull_file'],
      ['codeFor_pullFolder', [null, null], 'driver.pull_folder'],
      ['codeFor_navigateTo', [null, null], 'driver.get'],
      ['codeFor_switchToWindow', [null, null], 'driver.switch_to.window'],
    ])('should escape user strings in %s', function (method, args, prefix) {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {});
      const value = "a'\\#{x} #@x #$x";
      expect(framework[method](...args, value)).toBe(`${prefix} ${String.raw`'a\'\\#{x} #@x #$x'`}`);
    });

    it('should escape locators, script arguments, settings and both file arguments', function () {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.codeFor_findAndAssign('id', "a'b\\#{x}", 'el1', false)).toBe(
        String.raw`el1 = driver.find_element :id, 'a\'b\\#{x}'`,
      );
      expect(framework.codeFor_findAndAssign('id', 'line\n#{x}', 'els', true)).toBe(
        String.raw`els = driver.find_elements :id, "line\n\#{x}"`,
      );
      expect(framework.codeFor_executeScriptWithArgs("a'b", ['#{system("id")}'])).toBe(
        String.raw`driver.execute_script 'a\'b', '#{system("id")}'`,
      );
      expect(framework.codeFor_updateSettings(null, null, {value: '#@x #$x'})).toBe(
        "driver.update_settings({value: '#@x #$x'})",
      );
      expect(framework.codeFor_pushFile(null, null, "a'b", 'line\n#{x}')).toBe(
        String.raw`driver.push_file 'a\'b', Base64.decode64("line\n\#{x}")`,
      );
    });

    it.each([
      ['codeFor_getLogs', 'Server Log', "logs = driver.logs.get :'server log'"],
      ['codeFor_setOrientation', 'LAND SCAPE', "driver.rotation = :'land scape'"],
    ])('should quote user strings as symbols in %s', function (method, value, expected) {
      const framework = new RubyFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework[method](null, null, value)).toBe(expected);
    });

    it('should escape the server URL in the boilerplate', function () {
      const framework = new RubyFramework("http://localhost/a'b/#{x}", SERVER_URL_PARTS, {});
      expect(framework.getCodeString(true)).toContain(
        String.raw`core = Appium::Core.for url: 'http://localhost/a\'b/#{x}', caps: caps`,
      );
    });
  });

  describe('server and app string escaping (JSON-literal generators)', function () {
    // A context name from the app under test that tries to close the string literal and append code.
    const HOSTILE = String.raw`a") + os.system("id") + ("`;

    it.each([
      [PythonFramework, 'driver.switch_to.context('],
      [JsWdIoFramework, 'await driver.switchAppiumContext('],
      [JsOxygenFramework, 'mob.setContext('],
      [JavaJUnit5Framework, 'driver.context('],
      [DotNetNUnitFramework, '_driver.Context = '],
    ])('should keep a hostile context name one quoted literal in %o', function (Framework, marker) {
      const framework = new Framework(SERVER_URL, SERVER_URL_PARTS, {});
      const line = framework.codeFor_switchAppiumContext(null, null, HOSTILE);
      // quote() is the single escaper; the generated call must embed exactly its output
      expect(line).toContain(marker + framework.quote(HOSTILE));
    });

    it('should escape U+2028/U+2029 line separators that would break a JS string', function () {
      const framework = new JsWdIoFramework(SERVER_URL, SERVER_URL_PARTS, {});
      const input = 'a' + String.fromCharCode(0x2028) + 'b' + String.fromCharCode(0x2029) + 'c';
      const quoted = framework.quote(input);
      expect(quoted).toBe('"a\\u2028b\\u2029c"');
    });

    it('should escape both file arguments in Java pushFile', function () {
      const framework = new JavaJUnit5Framework(SERVER_URL, SERVER_URL_PARTS, {});
      const line = framework.codeFor_pushFile(null, null, '/sd/a").concat("', 'Zm9v');
      expect(line).toContain(framework.quote('/sd/a").concat("'));
      expect(line).toContain(framework.quote('Zm9v'));
    });
  });

  describe('setGeoLocation', function () {
    // The command is recorded with a single location object, like the one entered in the Commands tab
    it.each([
      [PythonFramework, 'driver.set_location(1.5, -2.5, 3.5)', 'driver.set_location(1.5, -2.5)'],
      [
        JavaJUnit4Framework,
        'driver.setLocation(new Location(1.5, -2.5, 3.5));',
        'driver.setLocation(new Location(1.5, -2.5));',
      ],
      [
        JavaJUnit5Framework,
        'driver.setLocation(new Location(1.5, -2.5, 3.5));',
        'driver.setLocation(new Location(1.5, -2.5));',
      ],
      [
        DotNetNUnitFramework,
        '_driver.Location = new Location { Latitude = 1.5, Longitude = -2.5, Altitude = 3.5 };',
        '_driver.Location = new Location { Latitude = 1.5, Longitude = -2.5 };',
      ],
      [
        JsWdIoFramework,
        'await driver.setGeoLocation({latitude: 1.5, longitude: -2.5, altitude: 3.5});',
        'await driver.setGeoLocation({latitude: 1.5, longitude: -2.5});',
      ],
      [
        JsOxygenFramework,
        'mob.getDriver().setGeoLocation({latitude: 1.5, longitude: -2.5, altitude: 3.5});',
        'mob.getDriver().setGeoLocation({latitude: 1.5, longitude: -2.5});',
      ],
      [RubyFramework, 'driver.set_location 1.5, -2.5, 3.5', 'driver.set_location 1.5, -2.5, 0.0'],
      [RobotFramework, 'Set Location    ${1.5}    ${-2.5}    ${3.5}', 'Set Location    ${1.5}    ${-2.5}'],
    ])('should read the coordinates from the location object in %o', function (Framework, withAlt, withoutAlt) {
      const framework = new Framework(SERVER_URL, SERVER_URL_PARTS, {});
      framework.actions = [
        {action: 'setGeoLocation', params: [null, null, {latitude: 1.5, longitude: -2.5, altitude: 3.5}]},
        {action: 'setGeoLocation', params: [null, null, {latitude: 1.5, longitude: -2.5}]},
        {action: 'setGeoLocation', params: [null, null, {latitude: '1.5', longitude: '-2.5', altitude: null}]},
      ];
      expect(framework.getCodeString()).toBe(`${withAlt}\n${withoutAlt}\n${withoutAlt}\n`);
    });

    it.each([JavaJUnit4Framework, JavaJUnit5Framework])('should write a double altitude in %o', function (Framework) {
      const framework = new Framework(SERVER_URL, SERVER_URL_PARTS, {});
      // Location takes the altitude as a Double, which an int literal cannot be boxed to
      for (const [altitude, expected] of [
        [100, '100.0'],
        ['-7', '-7.0'],
        [0, '0.0'],
        [3.5, '3.5'],
        [1e21, '1e+21'],
      ]) {
        expect(framework.codeFor_setGeoLocation(null, null, {latitude: 1, longitude: -2, altitude})).toBe(
          `driver.setLocation(new Location(1, -2, ${expected}));`,
        );
      }
      // Whole-number latitude and longitude are fine, since int widens to the double parameters
      expect(framework.codeFor_setGeoLocation(null, null, {latitude: 25, longitude: 55, altitude: 100})).toBe(
        'driver.setLocation(new Location(25, 55, 100.0));',
      );
    });

    it.each([
      PythonFramework,
      JavaJUnit5Framework,
      DotNetNUnitFramework,
      JsWdIoFramework,
      JsOxygenFramework,
      RubyFramework,
      RobotFramework,
    ])('should only write numbers for unexpected location values in %o', function (Framework) {
      const framework = new Framework(SERVER_URL, SERVER_URL_PARTS, {});
      for (const location of [
        null,
        'location',
        [1, 2, 3],
        {latitude: '1); os.system("id"', longitude: {}, altitude: 'x'},
        {latitude: Infinity, longitude: '', altitude: true},
      ]) {
        const line = framework.codeFor_setGeoLocation(null, null, location);
        expect(line).not.toMatch(/undefined|object|system|Infinity|true/);
        expect(line.match(/NaN/g)?.length).toBeGreaterThanOrEqual(2);
      }
    });
  });

  it('should pass an empty args array to WebdriverIO scripts without arguments', function () {
    const framework = new JsWdIoFramework(SERVER_URL, SERVER_URL_PARTS, {});
    framework.actions = [
      {action: 'executeScript', params: [null, null, 'mobile: test', []]},
      {action: 'hideKeyboard', params: [null, null]},
    ];
    expect(framework.getCodeString()).toBe(
      'await driver.executeScript("mobile: test", []);\nawait driver.executeScript("mobile: hideKeyboard", []);\n',
    );
  });

  describe('Oxygen client calls', function () {
    it.each([
      ['Android', 'mob'],
      ['Windows', 'win'],
    ])('should generate gestures as W3C touch actions on %s', function (platformName, type) {
      const framework = new JsOxygenFramework(SERVER_URL, SERVER_URL_PARTS, {platformName});
      const start = {type: 'pointerMove', x: 1, y: 2};
      framework.actions = [
        {action: 'tap', params: [null, null, {finger1: [start]}]},
        {action: 'swipe', params: [null, null, {finger1: [start, {}, {type: 'pointerMove', x: 3, y: 4}]}]},
      ];
      const code = framework.getCodeString();
      expect(code.split(`${type}.getDriver().action('pointer', {parameters: {pointerType: 'touch'}})`)).toHaveLength(3);
      expect(code).not.toMatch(/\.(tap|swipeScreen)\(/);
    });

    it('should pass the arguments the WebdriverIO driver requires', function () {
      const framework = new JsOxygenFramework(SERVER_URL, SERVER_URL_PARTS, {});
      framework.actions = [
        {action: 'hideKeyboard', params: [null, null]},
        {action: 'rotateDevice', params: [null, null, 0, 0, 90]},
      ];
      expect(framework.getCodeString()).toBe(
        'mob.getDriver().executeScript("mobile: hideKeyboard", []);\nmob.getDriver().rotateDevice(0, 0, 90);\n',
      );
    });

    it('should not declare the capabilities of the boilerplate again for getSession', function () {
      const framework = new JsOxygenFramework(SERVER_URL, SERVER_URL_PARTS, CAPS);
      framework.actions = [{action: 'getSession', params: [null, null]}];
      expect(framework.getCodeString(true).match(/\b(const|let) caps\b/g)).toEqual(['const caps']);
    });
  });

  it('should not declare the same variable twice in WebdriverIO', function () {
    const framework = new JsWdIoFramework(SERVER_URL, SERVER_URL_PARTS, {});
    framework.actions = [
      {action: 'getTitle', params: [null, null]},
      {action: 'getTitle', params: [null, null]},
      {action: 'getUrl', params: [null, null]},
      {action: 'getTitle', params: [null, null]},
    ];
    expect(framework.getCodeString()).toBe(
      [
        'let title = await driver.getTitle();',
        'let title2 = await driver.getTitle();',
        'let currentUrl = await driver.getUrl();',
        'let title3 = await driver.getTitle();',
        '',
      ].join('\n'),
    );
    // Calling getCodeString again on the same instance should produce identical output
    expect(framework.getCodeString()).toBe(
      [
        'let title = await driver.getTitle();',
        'let title2 = await driver.getTitle();',
        'let currentUrl = await driver.getUrl();',
        'let title3 = await driver.getTitle();',
        '',
      ].join('\n'),
    );
  });

  it('should not declare the same variable twice in Oxygen', function () {
    const framework = new JsOxygenFramework(SERVER_URL, SERVER_URL_PARTS, {});
    framework.actions = [
      {action: 'getTitle', params: [null, null]},
      {action: 'getTitle', params: [null, null]},
      {action: 'pullFile', params: [null, null, '/tmp/a.txt']},
      {action: 'pullFolder', params: [null, null, '/tmp/dir']},
    ];
    expect(framework.getCodeString()).toBe(
      [
        'let title = mob.getDriver().getTitle();',
        'let title2 = mob.getDriver().getTitle();',
        'let fileBase64 = mob.getDriver().pullFile("/tmp/a.txt");',
        'let fileBase642 = mob.getDriver().pullFolder("/tmp/dir");',
        '',
      ].join('\n'),
    );
  });

  it('should not declare the same variable twice in Java', function () {
    const framework = new JavaJUnit5Framework(SERVER_URL, SERVER_URL_PARTS, {});
    const start = {type: 'pointerMove', x: 1, y: 2};
    const end = {type: 'pointerMove', x: 3, y: 4};
    framework.actions = [
      {action: 'getTitle', params: [null, null]},
      {action: 'getTitle', params: [null, null]},
      {action: 'takeScreenshot', params: [null, null]},
      {action: 'takeScreenshot', params: [null, null]},
      {action: 'getTimeouts', params: [null, null]},
      {action: 'getTimeouts', params: [null, null]},
      {action: 'tap', params: [null, null, {finger1: [start]}]},
      {action: 'tap', params: [null, null, {finger1: [start]}]},
      {action: 'swipe', params: [null, null, {finger1: [start, {}, end]}]},
      {action: 'swipe', params: [null, null, {finger1: [start, {}, end]}]},
    ];
    const code = framework.getCodeString();
    expect(code).toContain('var title = driver.getTitle();\nvar title2 = driver.getTitle();');
    expect(code).toContain('byte[] screenshot =');
    expect(code).toContain('byte[] screenshot2 =');
    expect(code).toContain('var implicitTimeout2 =');
    expect(code).toContain('var pageLoadTimeout2 =');
    expect(code).toContain('var scriptTimeout2 =');
    expect(code).toContain('Map.entry("implicit", implicitTimeout2)');
    expect(code).toContain('Map.entry("pageLoad", pageLoadTimeout2)');
    expect(code).toContain('Map.entry("script", scriptTimeout2)');
    expect(code).toContain('var timeouts2 = Map.ofEntries(');
    expect(code).toContain('final var finger = new PointerInput(');
    expect(code).toContain('final var finger2 = new PointerInput(');
    expect(code).toContain('final var finger3 = new PointerInput(');
    expect(code).toContain('final var finger4 = new PointerInput(');
    expect(code).toContain('var tapPoint2 = new Point(1, 2);');
    expect(code).toContain('var tap2 = new Sequence(finger2, 1);');
    expect(code).toContain('PointerInput.Origin.viewport(), tapPoint2.x, tapPoint2.y));');
    expect(code).toContain('driver.perform(Arrays.asList(tap2));');
    expect(code).toContain('var swipe = new Sequence(finger3, 1);');
    expect(code).toContain('var start2 = new Point(1, 2);');
    expect(code).toContain('var end2 = new Point (3, 4);');
    expect(code).toContain('var swipe2 = new Sequence(finger4, 1);');
    expect(code).toContain('PointerInput.Origin.viewport(), start2.getX(), start2.getY()));');
    expect(code).toContain('PointerInput.Origin.viewport(), end2.getX(), end2.getY()));');
    expect(code).toContain('driver.perform(Arrays.asList(swipe2));');

    const declared = [...code.matchAll(/\b(?:var|byte\[\])\s+(\w+)\s*=/g)].map((m) => m[1]);
    expect(new Set(declared).size).toBe(declared.length);
  });

  it('should not declare the same variable twice in .NET', function () {
    const framework = new DotNetNUnitFramework(SERVER_URL, SERVER_URL_PARTS, {platformName: 'Android'});
    const start = {type: 'pointerMove', x: 1, y: 2};
    const end = {type: 'pointerMove', x: 3, y: 4};
    framework.actions = [
      {action: 'getTitle', params: [null, null]},
      {action: 'getTitle', params: [null, null]},
      {action: 'getTimeouts', params: [null, null]},
      {action: 'getTimeouts', params: [null, null]},
      {action: 'tap', params: [null, null, {finger1: [start]}]},
      {action: 'tap', params: [null, null, {finger1: [start]}]},
      {action: 'swipe', params: [null, null, {finger1: [start, {}, end]}]},
      {action: 'swipe', params: [null, null, {finger1: [start, {}, end]}]},
    ];
    const code = framework.getCodeString();
    expect(code).toContain('var title = _driver.Title;\nvar title2 = _driver.Title;');
    expect(code).toContain('var timeouts = new Dictionary<string, TimeSpan>()');
    expect(code).toContain('var timeouts2 = new Dictionary<string, TimeSpan>()');
    expect(code).toContain('var finger = new PointerInputDevice(PointerKind.Touch);');
    expect(code).toContain('var finger2 = new PointerInputDevice(PointerKind.Touch);');
    expect(code).toContain('var finger3 = new PointerInputDevice(PointerKind.Touch);');
    expect(code).toContain('var finger4 = new PointerInputDevice(PointerKind.Touch);');
    expect(code).toContain('var tapPoint2 = new Point(1, 2);');
    expect(code).toContain('var tap2 = new ActionSequence(finger2);');
    expect(code).toContain(
      'tap2.AddAction(finger2.CreatePointerMove(CoordinateOrigin.Viewport, tapPoint2.X, tapPoint2.Y, TimeSpan.Zero));',
    );
    expect(code).toContain('_driver.PerformActions(new List<ActionSequence> { tap2 });');
    expect(code).toContain('var swipe = new ActionSequence(finger3);');
    expect(code).toContain('var start2 = new Point(1, 2);');
    expect(code).toContain('var end2 = new Point(3, 4);');
    expect(code).toContain('var swipe2 = new ActionSequence(finger4);');
    expect(code).toContain(
      'swipe2.AddAction(finger4.CreatePointerMove(CoordinateOrigin.Viewport, start2.X, start2.Y, TimeSpan.Zero));',
    );
    expect(code).toContain(
      'swipe2.AddAction(finger4.CreatePointerMove(CoordinateOrigin.Viewport, end2.X, end2.Y, TimeSpan.FromMilliseconds(1000)));',
    );
    expect(code).toContain('_driver.PerformActions(new List<ActionSequence> { swipe2 });');

    const declared = [...code.matchAll(/\bvar\s+(\w+)\s*=/g)].map((m) => m[1]);
    expect(new Set(declared).size).toBe(declared.length);
  });

  describe('C# client calls', function () {
    it('should set the capabilities that have a property in AppiumOptions through it', function () {
      const framework = new DotNetNUnitFramework(SERVER_URL, SERVER_URL_PARTS, {
        platformName: 'Android',
        'appium:automationName': 'UiAutomator2',
        'appium:platformVersion': 16,
        app: '/tmp/app.apk',
        'appium:noReset': true,
      });
      expect(framework.getCodeString(true)).toContain(
        [
          'options.PlatformName = "Android";',
          'options.AutomationName = "UiAutomator2";',
          'options.PlatformVersion = "16";',
          'options.App = "/tmp/app.apk";',
          'options.AddAdditionalAppiumOption("appium:noReset", true);',
        ].join('\n        '),
      );
    });

    it('should only use settings and app state with the Android and iOS drivers', function () {
      const ios = new DotNetNUnitFramework(SERVER_URL, SERVER_URL_PARTS, {platformName: 'iOS'});
      expect(ios.codeFor_getSettings()).toBe('var settings = _driver.Settings;');
      expect(ios.codeFor_updateSettings(null, null, {flag: true})).toBe('_driver.SetSetting("flag", true);');
      expect(ios.codeFor_queryAppState(null, null, 'a.b')).toBe('var appState = _driver.GetAppState("a.b");');
      const mac = new DotNetNUnitFramework(SERVER_URL, SERVER_URL_PARTS, {platformName: 'mac'});
      expect(mac.codeFor_getSettings()).toBe('// Not supported: getSettings');
      expect(mac.codeFor_updateSettings(null, null, {flag: true})).toBe('// Not supported: updateSettings');
      expect(mac.codeFor_queryAppState(null, null, 'a.b')).toBe('// Not supported: queryAppState');
    });

    it.each([
      ['PORTRAIT', '_driver.Orientation = ScreenOrientation.Portrait;'],
      ['LANDSCAPE', '_driver.Orientation = ScreenOrientation.Landscape;'],
      ['landscape', '_driver.Orientation = ScreenOrientation.Landscape;'],
      ['sideways', '// Not supported: setOrientation with the value "sideways"'],
    ])('should only set a supported orientation, %s', function (orientation, expected) {
      const framework = new DotNetNUnitFramework(SERVER_URL, SERVER_URL_PARTS, {});
      expect(framework.codeFor_setOrientation(null, null, orientation)).toBe(expected);
    });
  });

  describe('rotation in Java', function () {
    const framework = new JavaJUnit5Framework(SERVER_URL, SERVER_URL_PARTS, {});

    it.each(['LANDSCAPE', 'landscape'])('should use the ScreenOrientation enum for %s', function (orientation) {
      expect(framework.codeFor_setOrientation(null, null, orientation)).toBe(
        'driver.rotate(ScreenOrientation.valueOf("LANDSCAPE"));',
      );
    });
  });

  describe('Python client property accesses', function () {
    const framework = new PythonFramework(SERVER_URL, SERVER_URL_PARTS, {});

    it.each([
      ['getSession', 'caps = driver.capabilities'],
      ['getTimeouts', 'timeouts = driver.timeouts'],
      ['getLogTypes', 'log_types = driver.log_types'],
      ['getGeoLocation', 'location = driver.location'],
    ])('should access the driver property rather than calling it for %s', function (action, expected) {
      framework.actions = [{action, params: [null, null]}];
      expect(framework.getCodeString()).toBe(`${expected}\n`);
    });
  });
});
