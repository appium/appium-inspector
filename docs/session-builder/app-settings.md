---
hide:
    - toc

title: Application Settings
---

The application settings can be accessed using the button in the top-right of the Session Builder screen.

![App Settings Button](assets/images/app-settings.png)

## Refresh Options

By default, when refreshing the app source/screenshot, the Inspector requests the screenshot before
the source. It is possible to reverse this order, which can help reduce potential source/screenshot
mismatches, in case the screenshot updates while the source is still loading. In web/hybrid app
mode, the source of a webview is always requested last, as it needs the element positions calculated
during the same refresh.

## Theme

By default, the Inspector follows the system theme, but it is possible to explicitly switch to
a light or dark theme.

## Language

The language dropdown allows you to change the entire application language. Currently there are over 20
available languages with community-provided translations!

!!! note

    Most languages only include partial translations. You can help by providing your translations on
    [Crowdin](https://crowdin.com/project/appium-desktop)!
