use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(BingoSquare::Table)
                    .if_not_exists()
                    .col(ColumnDef::new(BingoSquare::Board).string().not_null())
                    .col(ColumnDef::new(BingoSquare::Square).string().not_null())
                    .col(
                        ColumnDef::new(BingoSquare::Checked)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .col(
                        ColumnDef::new(BingoSquare::UpdatedAt)
                            .date_time()
                            .not_null()
                            .default(Expr::current_timestamp()),
                    )
                    .primary_key(
                        Index::create()
                            .col(BingoSquare::Board)
                            .col(BingoSquare::Square),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(BingoSquare::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
enum BingoSquare {
    Table,
    Board,
    Square,
    Checked,
    UpdatedAt,
}
