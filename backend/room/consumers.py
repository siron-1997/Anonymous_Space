import uuid
import json
import logging
import asyncio
from channels.generic.websocket import AsyncWebsocketConsumer

logger = logging.getLogger(__name__)

class RoomConsumer(AsyncWebsocketConsumer):
    # 訪問者数
    visitor_count: int = 0
    # 訪問者の情報
    visitor_info: list = []

    """
    クライアントがWebSocketに接続したときに実行し、
    接続を特定のグループ (room) に追加して接続を受け入れる
    """
    async def connect(self):
        self.room_group_name: str = 'room'
        # ルームグループに参加
        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        # 接続を受け入れる
        await self.accept()
        # 訪問者IDを生成
        RoomConsumer.visitor_id = str(uuid.uuid4())[:8]
        # 訪問者の情報を保存
        RoomConsumer.visitor_info.append({
            'channel_name': self.channel_name,                # チャンネル
            'id': RoomConsumer.visitor_id[self.channel_name], # 訪問者ID
            'position': { 'x': 0, 'y': 0.3, 'z': 10 },        # 初期位置
            'rotation': { 'x': 0, 'y': 0, 'z': 0}             # 初期回転
        })
        # ログ出力
        logger.info(f"{self.channel_name} チャンネルを {self.room_group_name} に追加しました")
        logger.info(f"{visitor_id}が参加しました")
        logger.info(f"訪問者数: {len(RoomConsumer.visitor_info)}")
        logger.info(f"訪問者情報: {RoomConsumer.visitor_info}")
        # WebSocket に訪問者数と訪問者情報を送信
        await self.send(text_data=json.dumps({
            'my_id': RoomConsumer.visitor_id[self.channel_name],
            'visitor_info': RoomConsumer.visitor_info
        }))
        # ルームグループに訪問者情報をブロードキャスト
        await self.channel_layer.group_send(
            self.room_group_name, {
                'type': 'broadcast_visitor_all'
            }
        )

    """
    クライアントがWebSocketから切断したときに呼び出され、
    接続を特定のグループ (room) から削除する
    """
    async def disconnect(self, close_code):
        # 退出グループ
        await self.channel_layer.group_discard(self.room_group_name, self.channel_name)
        # 退出者のIDを取得
        visitor_id: str = next((info['id'] for info in RoomConsumer.visitor_info if info['channel_name'] == self.channel_name), None)
        # 訪問者情報から退出者を削除
        RoomConsumer.visitor_info = [info for info in RoomConsumer.visitor_info if info['channel_name'] != self.channel_name]
        # ログ出力
        logger.info(f"{self.channel_name} チャンネルを {self.room_group_name} から削除")
        logger.info(f"{visitor_id}が退出しました")
        logger.info(f"訪問者数: {len(RoomConsumer.visitor_info)}")
        logger.info(f"訪問者情報: {RoomConsumer.visitor_info}")
        # WebSocket に訪問者数と訪問者情報を送信
        await self.send(text_data=json.dumps({
            'visitor_info': RoomConsumer.visitor_info
        }))
        # ルームグループに訪問者情報をブロードキャスト
        await self.channel_layer.group_send(
            self.room_group_name, {
                'type': 'broadcast_visitor_all'
            }
        )

    """
    クライアントからメッセージを受信したときに実行し、
    受信したメッセージを特定のグループ(room)へ送信
    """
    async def receive(self, text_data):
        text_data_json = json.loads(text_data)
        position = text_data_json['position']
        rotation = text_data_json['rotation']
        # 訪問者の情報を更新
        for info in RoomConsumer.visitor_info:
            if info['channel_name'] == self.channel_name:
                info['position'] = position
                info['rotation'] = rotation
                break
        # ルームグループに訪問者情報をブロードキャスト
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'broadcast_visitor_all'
            }
        )

    """
    訪問者情報をブロードキャスト
    """
    async def broadcast_visitor_info(self, event):
        await self.send(text_data=json.dumps({
            'visitor_info': RoomConsumer.visitor_info
        }))

    """
    訪問者数をブロードキャスト
    """
    async def broadcast_visitor_count(self, event):
        await self.send(text_data=json.dumps({
            'visitor_count': RoomConsumer.visitor_count
        }))

    """
    訪問者情報、訪問者数をブロードキャスト
    """
    async def broadcast_visitor_all(self, event):
        await self.broadcast_visitor_count(event)
        await self.broadcast_visitor_info(event)
