-- seed.sql
INSERT INTO ideas (title, description) VALUES
('Тёмная тема', 'Добавить тёмную тему на весь сайт'),
('Экспорт CSV', 'Возможность экспортировать список идей в CSV'),
('Мобильное приложение', 'Сделать приложение для iOS/Android'),
('Интеграция с Slack', 'Уведомления о новых идеях в Slack'),
('Поиск по тегам', 'Фильтр и поиск идей по тегам');

-- sample votes (hashed placeholders)
INSERT INTO ip_counters (ip_hash, count) VALUES
('samplehash1', 2), ('samplehash2', 1)
ON CONFLICT DO NOTHING;

INSERT INTO votes (idea_id, ip_hash) VALUES
(1, 'samplehash1'), (2, 'samplehash1'), (1, 'samplehash2')
ON CONFLICT DO NOTHING;
