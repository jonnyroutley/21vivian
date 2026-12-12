use std::sync::Arc;

use chrono::Utc;
use entity::bingo_squares;
use poem_openapi::{param::Path, payload::Json, ApiResponse, Object, OpenApi, Tags};
use sea_orm::{
    sea_query::OnConflict, ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, Set,
};

const MAX_ID_LEN: usize = 64;

#[derive(Tags)]
enum ApiTags {
    Bingo,
}

pub struct BingoApi {
    pub db: Arc<DatabaseConnection>,
}

#[derive(Clone, Debug, Object)]
struct BingoSquareDto {
    square: String,
    checked: bool,
    updated_at: String,
}

#[derive(Object, Debug)]
struct SetBingoSquareInput {
    checked: bool,
}

#[derive(ApiResponse)]
enum GetBingoBoardResponse {
    #[oai(status = 200)]
    Ok(Json<Vec<BingoSquareDto>>),
    #[oai(status = 400)]
    BadRequest,
    #[oai(status = 500)]
    InternalServerError,
}

#[derive(ApiResponse)]
enum SetBingoSquareResponse {
    #[oai(status = 200)]
    Ok(Json<BingoSquareDto>),
    #[oai(status = 400)]
    BadRequest,
    #[oai(status = 500)]
    InternalServerError,
}

fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= MAX_ID_LEN
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn to_dto(model: bingo_squares::Model) -> BingoSquareDto {
    BingoSquareDto {
        square: model.square,
        checked: model.checked,
        updated_at: model.updated_at.and_utc().to_rfc3339(),
    }
}

#[OpenApi]
impl BingoApi {
    /// Every square of a board that has ever been toggled.
    #[oai(path = "/bingo/:board", method = "get", tag = "ApiTags::Bingo")]
    async fn get_board(&self, Path(board): Path<String>) -> GetBingoBoardResponse {
        if !valid_id(&board) {
            return GetBingoBoardResponse::BadRequest;
        }

        match bingo_squares::Entity::find()
            .filter(bingo_squares::Column::Board.eq(board))
            .all(&*self.db)
            .await
        {
            Ok(squares) => {
                GetBingoBoardResponse::Ok(Json(squares.into_iter().map(to_dto).collect()))
            }
            Err(err) => {
                println!("Error fetching bingo board:\n{:?}", err);
                GetBingoBoardResponse::InternalServerError
            }
        }
    }

    #[oai(path = "/bingo/:board/:square", method = "put", tag = "ApiTags::Bingo")]
    async fn set_square(
        &self,
        Path(board): Path<String>,
        Path(square): Path<String>,
        Json(input): Json<SetBingoSquareInput>,
    ) -> SetBingoSquareResponse {
        if !valid_id(&board) || !valid_id(&square) {
            return SetBingoSquareResponse::BadRequest;
        }

        let now = Utc::now().naive_utc();
        let model = bingo_squares::ActiveModel {
            board: Set(board.clone()),
            square: Set(square.clone()),
            checked: Set(input.checked),
            updated_at: Set(now),
        };

        let result = bingo_squares::Entity::insert(model)
            .on_conflict(
                OnConflict::columns([bingo_squares::Column::Board, bingo_squares::Column::Square])
                    .update_columns([
                        bingo_squares::Column::Checked,
                        bingo_squares::Column::UpdatedAt,
                    ])
                    .to_owned(),
            )
            .exec(&*self.db)
            .await;

        match result {
            Ok(_) => SetBingoSquareResponse::Ok(Json(to_dto(bingo_squares::Model {
                board,
                square,
                checked: input.checked,
                updated_at: now,
            }))),
            Err(err) => {
                println!("Error saving bingo square:\n{:?}", err);
                SetBingoSquareResponse::InternalServerError
            }
        }
    }
}
