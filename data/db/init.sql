-- スキーマが存在しない場合は作成
CREATE SCHEMA IF NOT EXISTS anonymous_space;

-- ユーザー情報管理テーブル
CREATE TABLE IF NOT EXISTS anonymous_space.user_information_management(
    user_id varchar(10) PRIMARY KEY,
    ip_address inet,
    user_agent json
);
-- 3Dモデル管理テーブル
CREATE TABLE IF NOT EXISTS anonymous_space.three_model_management(
    model_id bigint PRIMARY KEY,
    title varchar(100),
    description text,
    file varchar(255),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    user_id varchar(10) REFERENCES anonymous_space.user_information_management(user_id)
);
-- 投稿メッセージ内容管理テーブル
CREATE TABLE IF NOT EXISTS anonymous_space.post_message_content_management(
    message_id bigint,
    body text,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    user_id varchar(10) REFERENCES anonymous_space.user_information_management(user_id),
    model_id bigint REFERENCES anonymous_space.three_model_management(model_id)
);