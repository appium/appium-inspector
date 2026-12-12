---
title: Header
---

The header of the Session Inspector contains various items that are key to interacting with the
device itself, or the [application source](./source.md).

![Inspector Header](./assets/images/header/app-header.png)

## Device System Controls

If using the Inspector with the XCUITest, UiAutomator2 or Espresso drivers, the first item group
in the header provides functionality specific to the device under test. The available items
generally correspond to a hardware button on an Android, iOS, iPadOS, tvOS or watchOS device:

![Android Buttons](./assets/images/header/system-buttons-android.png) ![XCUITest Buttons](./assets/images/header/system-buttons-xcuitest.png)

- Android: back / home / app switcher
- iOS/iPadOS/tvOS: buttons dropdown / Siri
    - The buttons listed in the dropdown correspond to values returned by the XCUITest driver's
      [`mobile: getPressableButtons`](https://appium.github.io/appium-xcuitest-driver/latest/reference/execute-methods/#mobile-getpressablebuttons) execute method
    - The Siri button will open a prompt for input text, which will be used as the Siri command.
      Please note that the command will not work if Siri is disabled.
- watchOS: buttons dropdown / Digital Crown rotation / gestures dropdown / Siri
    - Digital Crown rotation is based on the XCUITest driver's 
      [`mobile: rotateDigitalCrown`](https://appium.github.io/appium-xcuitest-driver/latest/reference/execute-methods/#mobile-rotatedigitalcrown) execute method
    - Gestures listed in the dropdown correspond to values supported by the XCUITest driver's
      [`mobile: performHandGesture`](https://appium.github.io/appium-xcuitest-driver/latest/reference/execute-methods/#mobile-performhandgesture) execute method

## Driver-Specific Controls

Certain header items correspond to driver-specific functionality, and are only shown in a session
for that driver.

### Display Switcher

!!! note

    This functionality is only supported for:

    * UiAutomator2 driver `6.6.0`+ sessions on devices running Android 11 or newer
    * XCUITest driver `12.17.0`+ sessions with `platformName: iOS`

![Multi-Display Button](./assets/images/header/multi-display-button.png)

The display switcher allows selecting the currently active device display. Pressing the
multi-display button will trigger discovery of available displays, and a new dropdown will be
created, listing all discovered displays.

![Multi-Display Dropdown](./assets/images/header/multi-display-dropdown.png)

Selecting a different display in the dropdown will automatically switch the screenshot and app
source to those of the new display. Most screenshot and element interactions will work as normal,
though depending on the driver, some functionality may still only target the default display (such
as device system buttons and MJPEG screenshot stream).

Pressing the multi-display button while multi-display mode is active will switch to the default
display and hide the dropdown.

### Window Switcher

!!! note

    This functionality is only supported for the UiAutomator2 driver.

![Window Switcher Button](./assets/images/header/window-switcher-button.png)

The window switcher allows changing the strategy for determining the active application window.
Pressing the button will reveal a new dropdown with 3 options.

![Window Switcher Dropdown](./assets/images/header/window-switcher-dropdown.png)

- Focused Window: the default strategy used by the driver
- Top-Most Window: this strategy selects the window with the highest Z-order as the active one. The
  top-most window is often the same as the focused window, but may be different for multi-window
  apps, or devices with multiple displays. This strategy corresponds to the
  `enableTopmostWindowFromActivePackage` driver setting being set to `true`.
- All Windows: this strategy includes all accessible windows in the page source. It corresponds to the
  `enableMultiWindows` driver setting being set to `true`.

Refer to the [UiAutomator2 Multi-Window Testing guide](https://appium.github.io/appium-uiautomator2-driver/latest/guides/multiwindow/)
for more information.

Pressing the window switcher button while the dropdown is visible will revert to the default
focused window strategy and hide the dropdown.

### Subdriver Buttons

!!! note

    This functionality is only supported for the Espresso driver.

![Subdriver Buttons](./assets/images/header/subdriver-buttons.png)

The subdriver buttons allow changing the currently active subdriver. Refer to the
[Espresso driver documentation](https://appium.github.io/appium-espresso-driver/latest/reference/settings/#driver)
for more details.

## Context Switcher

![Context Button Group](./assets/images/header/context-group.png)

The context switcher button group allows changing to a
[different application context](https://appium.io/docs/en/latest/guides/context/). By default, the
Inspector works in _native mode_, and makes no attempts to discover other contexts. Pressing the
globe icon will switch to _hybrid mode_, and the Inspector will start the context discovery process.

If no additional contexts are found, the button group will show a new yellow warning icon, which
in turn will show this explanation upon mouseover.

![No Additional Contexts Detected](./assets/images/header/no-additional-contexts.png)

However, if the Inspector _does_ discover more contexts, a new dropdown will appear. There will
also be a new blue icon, which will show further information upon mouseover.

![Multiple Contexts Detected](./assets/images/header/multiple-contexts.png)

The current context can now be switched by selecting the new context in the dropdown.

!!! note

    The Inspector does not automatically switch the current context if a new one is discovered. This
    must be explicitly done using the dropdown.

## Toggle Automatic Source Refresh

![Pause Source Refresh Button](./assets/images/header/refresh-source-pause.png) ![Resume Source Refresh Button](./assets/images/header/refresh-source-resume.png)

!!! info

    This button is only visible when using MJPEG screenshotting capabilities like
    `appium:mjpegServerPort`.

This button allows to disable or re-enable refreshing the application XML source, when executing
actions that normally trigger a refresh (these are listed in the [Source tab page](./source.md#refreshing-the-source)).
While automatic refresh is disabled, the only way to refresh the source is by using the [Refresh button](#refresh-source-screenshot).

Disabling automatic refresh can be useful while interacting with the device through the [screenshot](./screenshot.md),
in situations when the application source is not important. If the XML source is complex and takes
some time to retrieve, disabling its retrieval allows for more seamless device interaction.

## Refresh Source & Screenshot

![Refresh Button](./assets/images/header/refresh-button.png)

This button triggers a manual refresh of the application screenshot and source, thereby retrieving
the latest data. It can also be triggered using the _Ctrl+Shift+R_ keyboard shortcut.

## Search for Element

![Search Button](./assets/images/header/search-button.png)

Click this button or press _Ctrl+Shift+F_ to open the **Search** tab and focus the selector
field. You can also select the tab directly. The [Screenshot panel](./screenshot.md) stays
interactive while you work with a query or its results.

Choose a locator strategy, enter a selector, and click **Search**. The available strategies
depend on the current driver and context.

![Locator strategies and selector field in the Search tab](./assets/images/header/search-inputs.png)

Inspector saves the 20 most recent searches across sessions. Click the history button below
the selector to show or hide searches supported by the current driver and context.

![Element Search History](./assets/images/header/search-history.png)

Select a history entry to reuse its strategy and selector. **Clear Search History** removes
all saved searches, including those hidden in the current context.

If the search finds any elements, the results below the form show how many matched, how long
the search took, and the ID of each match.

![Element Search Results](./assets/images/header/search-results.png)

Select an ID to highlight the element on the screenshot and enable the actions below.
If a screenshot is unavailable, you can still search, tap and send or clear text.

| Item | Description |
| --- | --- |
| ![Reveal Element in Source](./assets/images/header/search-reveal-element.png) | Switch to the [Source tab](./source.md) and select the element if Inspector can still match its ID. This requires the Source tab and element bounds to be available. |
| ![Tap Element](./assets/images/header/search-tap-element.png) | Tap the element |
| ![Send or Clear Element Text](./assets/images/header/search-send-clear-element-text.png) | Enter text to send to the element, or clear its text |

## Toggle Recorder

![Start Recording Button](./assets/images/header/record-start-button.png) ![Stop Recording Button](./assets/images/header/record-stop-button.png)

This button allows to enable or disable recording of various user interactions with the application,
and translate them into code that can be used with various [Appium clients](https://appium.io/docs/en/latest/ecosystem/clients/). Recording can also be toggled using the _Ctrl+Shift+V_ keyboard shortcut.

Interactions that can be recorded include:

- Actions for a specific element (tap/send keys/clear)
- Generic tap/swipe actions on the application screenshot
- [Mobile device system actions](#device-system-controls)
- [Driver commands](./commands.md)

!!! note

    Recording of custom gestures is not currently supported.

While recording is enabled, the [Recorder tab](./recorder.md) contents are automatically populated
with Appium client code for all supported interactions.

## Reload on Disconnect

![Reload on Disconnect Button](./assets/images/header/reload-on-disconnect-button.png)

This button controls the ability to automatically reload the session if the device under test
temporarily disconnects. The session reload is triggered upon any interaction with the Appium
session (selecting an element, interacting with the screenshot, searching for elements, etc.)
that returns a failed response. Since such a response is not guaranteed to be caused by a
disconnected device, this functionality is disabled by default.

## Detach from Session

![Detach Button](./assets/images/header/detach-button.png)

This button disconnects the Inspector from the active session and returns to the
[Session Builder](../session-builder/index.md), but the session itself ^^is not deleted^^, and
^^remains running^^ on the Appium server. This approach may be useful if you are attaching to an
existing session mid-test and want to resume the test afterwards, or if you want to reuse the
session later.

## Quit Session

![Quit Button](./assets/images/header/quit-button.png)

This button deletes the active session and returns to the Session Builder.
