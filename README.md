# Гномы Вроцлава

Карта гномов, маршруты, галерея, челлендж, профиль и рейтинг. Десять языков. Вход через Google и база общие с сайтом Manhole Covers Around the World.

## Запуск

1. **База.** Открой проект сайта люков в Supabase, раздел SQL Editor, New query. Вставь всё содержимое файла `supabase.sql` из отдельного вложения и нажми Run. Таблицы люков не меняются.
2. **Сайт.** Создай на GitHub публичный репозиторий, например `wroclaw-gnomes`, и загрузи все файлы из этой папки. Затем Settings, Pages, Deploy from a branch, main, / (root), Save. Адрес появится там же.
3. **Вход.** В Supabase открой Authentication, URL Configuration, Redirect URLs и добавь адрес сайта с `**` на конце, например `https://адрес/wroclaw-gnomes/**`. В Google ничего менять не нужно.

Проверка: открой сайт, нажми на гнома слева вверху, войди и отметь одного гнома с фото. Администратор сайта люков увидит в профиле раздел «На проверку».

## Данные

`map.json` и `gnomes.json`: © участники OpenStreetMap, лицензия ODbL 1.0 (https://www.openstreetmap.org/copyright). Взяты из public/data проекта okkindel/WroclawPixelMap, октябрь 2026. Ссылку на OpenStreetMap на карте убирать нельзя.
