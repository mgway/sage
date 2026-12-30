import {gql} from '@apollo/client';

const RECIPE_FIELDS = `
  id
  title
  servings
  prepMinutes
  cookMinutes
  notes
  source
  tags
  draft
  importStatus
  importError
  coverPhotoUrl
  coverThumbnailUrl
  ingredients { id quantity unit name note position section }
  steps { id text position }
  photos { id url thumbnailUrl position tags }
`;

export const MODIFY_CURRENT_USER_MUTATION = gql`
  mutation ModifyCurrentUser($displayName: String!) {
    modifyCurrentUser(displayName: $displayName) {
      id
      displayName
      email
    }
  }
`;

export const CURRENT_USER_QUERY = gql`
  query CurrentUser {
    currentUser {
      id
      displayName
      email
      memberOf {
        role
        space { id name }
      }
    }
  }
`;

export const SPACE_QUERY = gql`
  query Space($spaceId: ID!) {
    space(spaceId: $spaceId) {
      id
      name
      members {
        role
        user { id displayName email }
      }
      pendingInvites { email role createdAt }
    }
  }
`;

export const RECIPES_QUERY = gql`
  query Recipes($spaceId: ID!) {
    recipes(spaceId: $spaceId) {
      id
      title
      servings
      prepMinutes
      cookMinutes
      tags
      draft
      importStatus
      coverPhotoUrl
      coverThumbnailUrl
    }
  }
`;

export const RECIPE_QUERY = gql`
  query Recipe($spaceId: ID!, $id: ID!) {
    recipe(spaceId: $spaceId, id: $id) {
      ${RECIPE_FIELDS}
    }
  }
`;

export const SHARED_RECIPE_QUERY = gql`
  query SharedRecipe($token: ID!) {
    sharedRecipe(token: $token) {
      ${RECIPE_FIELDS}
    }
  }
`;

export const SHARE_RECIPE_MUTATION = gql`
  mutation ShareRecipe($spaceId: ID!, $id: ID!) {
    shareRecipe(spaceId: $spaceId, id: $id) {
      id
      shareToken
    }
  }
`;

export const COPY_SHARED_RECIPE_MUTATION = gql`
  mutation CopySharedRecipe($token: ID!, $spaceId: ID!) {
    copySharedRecipe(token: $token, spaceId: $spaceId) {
      id
    }
  }
`;

export const MENU_QUERY = gql`
  query Menu($spaceId: ID!) {
    menu(spaceId: $spaceId) {
      recipes {
        id
        title
        servings
        prepMinutes
        cookMinutes
        tags
        draft
        importStatus
        coverPhotoUrl
        coverThumbnailUrl
        ingredients { id quantity unit name note position section }
      }
      ingredients { id name quantity unit }
    }
  }
`;

export const ADD_RECIPE_TO_MENU_MUTATION = gql`
  mutation AddRecipeToMenu($spaceId: ID!, $recipeId: ID!) {
    addRecipeToMenu(spaceId: $spaceId, recipeId: $recipeId) { recipes { id } }
  }
`;

export const REMOVE_RECIPE_FROM_MENU_MUTATION = gql`
  mutation RemoveRecipeFromMenu($spaceId: ID!, $recipeId: ID!) {
    removeRecipeFromMenu(spaceId: $spaceId, recipeId: $recipeId) { recipes { id } }
  }
`;

export const CLEAR_MENU_MUTATION = gql`
  mutation ClearMenu($spaceId: ID!) {
    clearMenu(spaceId: $spaceId) { recipes { id } }
  }
`;

export const MARK_MENU_RECIPES_GROCERY_ADDED_MUTATION = gql`
  mutation MarkMenuRecipesGroceryAdded($spaceId: ID!, $recipeIds: [ID!]!) {
    markMenuRecipesGroceryAdded(spaceId: $spaceId, recipeIds: $recipeIds) {
      recipes { id }
      ingredients { id name quantity unit }
    }
  }
`;

export const BASIC_INGREDIENTS_QUERY = gql`
  query BasicIngredients($spaceId: ID!) {
    basicIngredients(spaceId: $spaceId)
  }
`;

export const ADD_BASIC_INGREDIENT_MUTATION = gql`
  mutation AddBasicIngredient($spaceId: ID!, $name: String!) {
    addBasicIngredient(spaceId: $spaceId, name: $name)
  }
`;

export const REMOVE_BASIC_INGREDIENT_MUTATION = gql`
  mutation RemoveBasicIngredient($spaceId: ID!, $name: String!) {
    removeBasicIngredient(spaceId: $spaceId, name: $name)
  }
`;

export const GROCERY_LISTS_QUERY = gql`
  query GroceryLists($spaceId: ID!) {
    groceryLists(spaceId: $spaceId) {
      id
      name
    }
  }
`;

export const GROCERY_LIST_QUERY = gql`
  query GroceryList($spaceId: ID!, $id: ID!) {
    groceryList(spaceId: $spaceId, id: $id) {
      id
      name
      items { id name note quantity unit checked position }
    }
  }
`;

export const CREATE_SPACE_MUTATION = gql`
  mutation CreateSpace($name: String!) {
    createSpace(name: $name) { id name }
  }
`;

export const MODIFY_SPACE_MUTATION = gql`
  mutation ModifySpace($spaceId: ID!, $name: String!) {
    modifySpace(spaceId: $spaceId, name: $name) { id name }
  }
`;

export const DELETE_SPACE_MUTATION = gql`
  mutation DeleteSpace($spaceId: ID!) {
    deleteSpace(spaceId: $spaceId)
  }
`;

export const INVITE_SPACE_MEMBER_MUTATION = gql`
  mutation InviteSpaceMember($spaceId: ID!, $email: String!) {
    inviteSpaceMember(spaceId: $spaceId, email: $email) {
      pending
      email
    }
  }
`;

export const REVOKE_SPACE_INVITE_MUTATION = gql`
  mutation RevokeSpaceInvite($spaceId: ID!, $email: String!) {
    revokeSpaceInvite(spaceId: $spaceId, email: $email)
  }
`;

export const REMOVE_SPACE_MEMBER_MUTATION = gql`
  mutation RemoveSpaceMember($spaceId: ID!, $userId: ID!) {
    removeSpaceMember(spaceId: $spaceId, userId: $userId)
  }
`;

export const CREATE_RECIPE_MUTATION = gql`
  mutation CreateRecipe($spaceId: ID!, $input: RecipeInput!) {
    createRecipe(spaceId: $spaceId, input: $input) { id }
  }
`;

export const MODIFY_RECIPE_MUTATION = gql`
  mutation ModifyRecipe($spaceId: ID!, $id: ID!, $input: RecipeInput!) {
    modifyRecipe(spaceId: $spaceId, id: $id, input: $input) {
      ${RECIPE_FIELDS}
    }
  }
`;

export const DELETE_RECIPE_MUTATION = gql`
  mutation DeleteRecipe($spaceId: ID!, $id: ID!) {
    deleteRecipe(spaceId: $spaceId, id: $id)
  }
`;

export const PREPARE_RECIPE_IMPORT_MUTATION = gql`
  mutation PrepareRecipeImport($spaceId: ID!, $files: [RecipeImportFileInput!]!) {
    prepareRecipeImport(spaceId: $spaceId, files: $files) {
      recipe { id }
      uploads { photoId uploadUrl contentType }
    }
  }
`;

export const START_RECIPE_IMPORT_MUTATION = gql`
  mutation StartRecipeImport($spaceId: ID!, $recipeId: ID!) {
    startRecipeImport(spaceId: $spaceId, recipeId: $recipeId) {
      id
      importStatus
    }
  }
`;

export const IMPORT_RECIPE_FROM_URL_MUTATION = gql`
  mutation ImportRecipeFromUrl($spaceId: ID!, $url: String!) {
    importRecipeFromUrl(spaceId: $spaceId, url: $url) {
      id
      importStatus
    }
  }
`;

export const PREPARE_RECIPE_COLLECTION_IMPORT_MUTATION = gql`
  mutation PrepareRecipeCollectionImport($spaceId: ID!, $files: [RecipeImportFileInput!]!) {
    prepareRecipeCollectionImport(spaceId: $spaceId, files: $files) {
      recipes { id }
      uploads { recipeId photoId uploadUrl contentType }
    }
  }
`;

export const START_RECIPE_COLLECTION_IMPORT_MUTATION = gql`
  mutation StartRecipeCollectionImport($spaceId: ID!, $recipeIds: [ID!]!) {
    startRecipeCollectionImport(spaceId: $spaceId, recipeIds: $recipeIds) {
      queued
      failed { recipeId message }
    }
  }
`;

export const REQUEST_RECIPE_PHOTO_UPLOAD_MUTATION = gql`
  mutation RequestRecipePhotoUpload($spaceId: ID!, $recipeId: ID!, $contentType: String!) {
    requestRecipePhotoUpload(spaceId: $spaceId, recipeId: $recipeId, contentType: $contentType) {
      photoId
      uploadUrl
      contentType
    }
  }
`;

export const CONFIRM_RECIPE_PHOTO_UPLOAD_MUTATION = gql`
  mutation ConfirmRecipePhotoUpload($spaceId: ID!, $recipeId: ID!, $photoId: ID!, $contentType: String!) {
    confirmRecipePhotoUpload(spaceId: $spaceId, recipeId: $recipeId, photoId: $photoId, contentType: $contentType) {
      id
      url
      thumbnailUrl
      position
    }
  }
`;

export const REMOVE_RECIPE_PHOTO_MUTATION = gql`
  mutation RemoveRecipePhoto($spaceId: ID!, $recipeId: ID!, $photoId: ID!) {
    removeRecipePhoto(spaceId: $spaceId, recipeId: $recipeId, photoId: $photoId)
  }
`;

export const REORDER_RECIPE_PHOTOS_MUTATION = gql`
  mutation ReorderRecipePhotos($spaceId: ID!, $recipeId: ID!, $photoIds: [ID!]!) {
    reorderRecipePhotos(spaceId: $spaceId, recipeId: $recipeId, photoIds: $photoIds) { id }
  }
`;

export const CREATE_GROCERY_LIST_MUTATION = gql`
  mutation CreateGroceryList($spaceId: ID!, $name: String!) {
    createGroceryList(spaceId: $spaceId, name: $name) { id name }
  }
`;

export const RENAME_GROCERY_LIST_MUTATION = gql`
  mutation RenameGroceryList($spaceId: ID!, $listId: ID!, $name: String!) {
    renameGroceryList(spaceId: $spaceId, listId: $listId, name: $name) { id name }
  }
`;

export const DELETE_GROCERY_LIST_MUTATION = gql`
  mutation DeleteGroceryList($spaceId: ID!, $listId: ID!) {
    deleteGroceryList(spaceId: $spaceId, listId: $listId)
  }
`;

export const ADD_GROCERY_ITEMS_MUTATION = gql`
  mutation AddGroceryItems($spaceId: ID!, $listId: ID!, $items: [GroceryItemInput!]!, $merge: Boolean) {
    addGroceryItems(spaceId: $spaceId, listId: $listId, items: $items, merge: $merge) { id }
  }
`;

export const MODIFY_GROCERY_ITEM_MUTATION = gql`
  mutation ModifyGroceryItem(
    $spaceId: ID!
    $listId: ID!
    $itemId: ID!
    $name: String!
    $note: String
    $quantity: Decimal
    $unit: Unit
    $checked: Boolean!
  ) {
    modifyGroceryItem(
      spaceId: $spaceId
      listId: $listId
      itemId: $itemId
      name: $name
      note: $note
      quantity: $quantity
      unit: $unit
      checked: $checked
    ) { id }
  }
`;

export const DELETE_GROCERY_ITEM_MUTATION = gql`
  mutation DeleteGroceryItem($spaceId: ID!, $listId: ID!, $itemId: ID!) {
    deleteGroceryItem(spaceId: $spaceId, listId: $listId, itemId: $itemId)
  }
`;

export const CLEAR_CHECKED_GROCERY_ITEMS_MUTATION = gql`
  mutation ClearCheckedGroceryItems($spaceId: ID!, $listId: ID!) {
    clearCheckedGroceryItems(spaceId: $spaceId, listId: $listId) { id }
  }
`;

export const REORDER_GROCERY_ITEMS_MUTATION = gql`
  mutation ReorderGroceryItems($spaceId: ID!, $listId: ID!, $itemIds: [ID!]!) {
    reorderGroceryItems(spaceId: $spaceId, listId: $listId, itemIds: $itemIds) { id }
  }
`;
