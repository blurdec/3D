# Schedule imports

The planner previews imports before saving. Files and screen captures are read in the browser. Saved class text uses the same Things records as manual entries. The source image is discarded after recognition.

| Source | Supported data |
| --- | --- |
| CSV | Columns `title,date,start,end`, with optional `room,teacher,credits,building,repeat,until`. Dates use YYYY-MM-DD. |
| ICS | Timed events, local time zones, weekly and alternate-week series, multiple weekdays, end dates or counts, exclusions, and single overridden occurrences. The planner uses the calendar's wall time. Timed UTC single events use the device's local time. All-day, overnight, and unsupported recurrence rules are skipped. |
| Images | PNG, JPG, or WebP up to 20 MB, from the camera or the device. A timetable written in lines; a line that starts with a day name (Thai or English) puts the classes below it on that day of the chosen week, otherwise the chosen date is used. Each class needs a time range and a title. Every field is edited and checked in the preview before saving, with one switch for repeating weekly. A drawn table or coloured blocks, with the days down the side or across the top, is read box by box (`src/schedule-cells.ts`): where a box stands gives its day and hours. When no boxes are found, a grid (days down the side, hours across the top) is read by another look that keeps where each word sits (`readScheduleGrid`): the day comes from the row, the time from the words in the box, otherwise from the box’s position, and such a time is marked in the preview. It is less accurate than lines: a box can be missed or misnamed. `/play?open=scan` opens it directly. |
| Google Calendar | After OAuth configuration, the user can read the selected week of their primary calendar and choose which classes to save. This action uses read-only access for the current request. Reimporting will skip matching saved classes. |

## Google Calendar configuration

1. In the Google Cloud project, enable the Google Calendar API and configure the OAuth consent screen and test users where applicable.
2. Create a Web application OAuth client with the actual HTTPS application origin in Authorized JavaScript origins.
3. Set `VITE_GOOGLE_CALENDAR_CLIENT_ID` to the public Web application client ID before the production build. The checked-in `.env.production` supplies the owner-approved public web client ID for standard production builds; local environment overrides are still possible. Never add credentials or tokens to VITE variables. The application uses the Google Identity Services token client with the `calendar.events.readonly` scope. The build enables the Calendar API in the app's content security policy only when this setting is present.
4. Verify the consent popup and import with an account authorized to use that OAuth client. The client ID and allowed origin can differ from the login client.

Refreshes are initiated by the user. Access tokens stay in browser memory for the fetch and are not stored alongside the planner records.

## OCR components

Tesseract.js and Tesseract.js Core are used under the Apache License 2.0. The build serves the licenses alongside the language models from `@tesseract.js-data/eng` and `@tesseract.js-data/tha`. The browser downloads the selected models from the same origin when image recognition is used.

- [Tesseract.js](https://github.com/naptha/tesseract.js)
- [Tesseract.js Core](https://github.com/naptha/tesseract.js-core)
- [Tessdata model packages](https://github.com/naptha/tessdata)
