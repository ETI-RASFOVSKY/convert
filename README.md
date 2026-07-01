# המרת וידאו לאודיו

אתר מקומי להמרת קבצי וידאו לאודיו עם אפשרות חיתוך — ללא מגבלת גודל קובץ.

העיבוד מתבצע **מקומית על המחשב שלך** באמצעות FFmpeg. הקבצים לא נשלחים לאינטרנט.

## דרישות מערכת

1. **Node.js** 18 ומעלה — [nodejs.org](https://nodejs.org)
2. **FFmpeg** — חובה להתקנה ולהוספה ל-PATH

### התקנת FFmpeg ב-Windows

```powershell
winget install FFmpeg
```

או הורדה ידנית מ-[ffmpeg.org](https://ffmpeg.org/download.html).

לאחר ההתקנה, ודא ש-FFmpeg זמין:

```powershell
ffmpeg -version
```

## התקנה

```bash
npm run install:all
```

## הרצה (פיתוח)

```bash
npm run dev
```

- ממשק: [http://localhost:5173](http://localhost:5173)
- שרת API: [http://localhost:3001](http://localhost:3001)

## הרצה (production)

```bash
npm run build
npm start
```

האתר יהיה זמין ב-[http://localhost:3001](http://localhost:3001)

## שימוש

1. גרור קובץ וידאו לאזור ההעלאה (או לחץ לבחירה)
2. צפה בתצוגה מקדימה ובחר טווח חיתוך עם הסליידרים או כפתורי "סמן מהנגן"
3. בחר פורמט אודיו (MP3, WAV, AAC, FLAC, OGG) ואיכות
4. לחץ **המר לאודיו**
5. לאחר סיום ההמרה — לחץ **הורד לאודיו**

## פורמטים נתמכים

| פורמט | תיאור |
|-------|--------|
| MP3   | הנפוץ ביותר, תומך בבחירת bitrate |
| WAV   | איכות מלאה, קובץ גדול |
| AAC   | איכות טובה, קובץ קטן |
| FLAC  | ללא אובדן איכות |
| OGG   | קוד פתוח |

## מגבלות

- אין מגבלת גודל קובץ בקוד — העלאה והמרה עובדות ישירות מהדיסק
- נדרש שטח דיסק פנוי מספיק בתיקיית `server/temp`
- קבצים זמניים נמחקים אוטומטית לאחר ההורדה או לאחר 30 דקות

## מבנה הפרויקט

```
├── client/     # ממשק React (עברית, RTL)
├── server/     # שרת Express + FFmpeg
└── package.json
```

## API

| Method | Path | תיאור |
|--------|------|--------|
| GET | `/api/health` | בדיקת זמינות FFmpeg |
| POST | `/api/upload` | העלאת וידאו |
| POST | `/api/convert` | התחלת המרה |
| GET | `/api/progress/:jobId` | התקדמות (SSE) |
| GET | `/api/download/:jobId` | הורדת אודיו |
| DELETE | `/api/job/:jobId` | ביטול וניקוי |
